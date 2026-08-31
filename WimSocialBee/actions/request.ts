"use server";

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import {
  UserRequest,
  RequestType,
  RequestPriority,
  RequestStatus,
} from "@/types/types";

/**
 * Retrieves the current authenticated user and their database role and category.
 */
async function getCurrentUser() {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error("Not authenticated");
  }

  const { data: user, error } = await supabase
    .from("User")
    .select("id, name, email, role, category, image, jobTitle")
    .eq("email", session.user.email)
    .single();

  if (error || !user) {
    throw new Error("User not found");
  }

  return user;
}

/**
 * Checks if a user has admin rights for requests:
 * Role === "admin" OR Category === "Top Management"
 */
function isUserAdmin(user: { role?: string; category?: string }) {
  const role = String(user.role || "").toLowerCase();
  const category = String(user.category || "").trim();
  return role === "admin" || category.toLowerCase() === "top management";
}

/**
 * Requires admin access (admin role or Top Management category).
 */
async function requireAdmin() {
  const user = await getCurrentUser();
  if (!isUserAdmin(user)) {
    throw new Error("Unauthorized: Admin or Top Management access required");
  }
  return user;
}

export interface CreateRequestInput {
  subject: string;
  description: string;
  request_type: RequestType;
  priority?: RequestPriority;
  is_anonymous: boolean;
}

/**
 * Submits a new user request.
 * If is_anonymous = true -> user_id is set to null.
 * If is_anonymous = false -> user_id is set to the current user's ID.
 */
export async function createRequest(input: CreateRequestInput): Promise<UserRequest> {
  const user = await getCurrentUser();

  const subject = (input.subject || "").trim();
  const description = (input.description || "").trim();
  const requestType = input.request_type || "other";
  const priority = input.priority || "medium";
  const isAnonymous = Boolean(input.is_anonymous);

  if (!subject) {
    throw new Error("Subject is required");
  }
  if (!description) {
    throw new Error("Description is required");
  }

  const now = new Date().toISOString();

  const payload: any = {
    subject,
    description,
    request_type: requestType,
    priority,
    status: "pending",
    is_anonymous: isAnonymous,
    user_id: isAnonymous ? null : user.id,
    created_at: now,
    updated_at: now,
  };

  const { data, error } = await supabase
    .from("user_requests")
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error("[CREATE_REQUEST_ERROR]", error);
    throw new Error(error.message || "Failed to submit request");
  }

  revalidatePath("/requests");
  revalidatePath("/admin/requests");

  return {
    id: data.id,
    subject: data.subject,
    description: data.description,
    request_type: data.request_type,
    priority: data.priority,
    status: data.status,
    is_anonymous: data.is_anonymous,
    user_id: data.user_id,
    admin_response: data.admin_response,
    responded_by: data.responded_by,
    responded_at: data.responded_at,
    created_at: data.created_at,
    updated_at: data.updated_at,
    user: isAnonymous ? null : user,
  };
}

/**
 * Returns all non-anonymous requests submitted by the currently logged-in user.
 * Anonymous requests never appear in the user's personal history.
 */
export async function getUserRequests(): Promise<UserRequest[]> {
  const user = await getCurrentUser();

  const { data, error } = await supabase
    .from("user_requests")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_anonymous", false)
    .order("created_at", { ascending: false });

  if (error) {
    if (
      error.code === "PGRST116" ||
      error.message?.includes("relation \"public.user_requests\" does not exist") ||
      error.code === "42P01"
    ) {
      console.warn("user_requests table not found.");
      return [];
    }
    console.error("[GET_USER_REQUESTS_ERROR]", error);
    throw new Error(error.message || "Failed to fetch user requests");
  }

  return (data || []).map((row: any) => ({
    id: row.id,
    subject: row.subject,
    description: row.description,
    request_type: row.request_type,
    priority: row.priority,
    status: row.status,
    is_anonymous: false,
    user_id: row.user_id,
    admin_response: row.admin_response,
    responded_by: row.responded_by,
    responded_at: row.responded_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    user,
  }));
}

/**
 * Allows a user to edit their own pending request.
 */
export async function updateUserRequest(
  requestId: string,
  input: {
    subject?: string;
    description?: string;
    request_type?: RequestType;
    priority?: RequestPriority;
  }
): Promise<UserRequest> {
  const user = await getCurrentUser();

  // Verify ownership and status
  const { data: existing, error: fetchErr } = await supabase
    .from("user_requests")
    .select("*")
    .eq("id", requestId)
    .single();

  if (fetchErr || !existing) {
    throw new Error("Request not found");
  }

  if (existing.user_id !== user.id || existing.is_anonymous) {
    throw new Error("Unauthorized: You can only edit your own identified requests");
  }

  if (existing.status !== "pending") {
    throw new Error("Only pending requests can be modified");
  }

  const updateData: any = {
    updated_at: new Date().toISOString(),
  };

  if (input.subject) updateData.subject = input.subject.trim();
  if (input.description) updateData.description = input.description.trim();
  if (input.request_type) updateData.request_type = input.request_type;
  if (input.priority) updateData.priority = input.priority;

  const { data, error } = await supabase
    .from("user_requests")
    .update(updateData)
    .eq("id", requestId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message || "Failed to update request");
  }

  revalidatePath("/requests");
  revalidatePath("/admin/requests");

  return {
    ...data,
    user,
  };
}

/**
 * Allows a user to delete their own pending request.
 */
export async function deleteUserRequest(requestId: string): Promise<{ success: boolean }> {
  const user = await getCurrentUser();

  const { data: existing, error: fetchErr } = await supabase
    .from("user_requests")
    .select("user_id, is_anonymous, status")
    .eq("id", requestId)
    .single();

  if (fetchErr || !existing) {
    throw new Error("Request not found");
  }

  if (existing.user_id !== user.id || existing.is_anonymous) {
    throw new Error("Unauthorized: You can only delete your own identified requests");
  }

  if (existing.status !== "pending") {
    throw new Error("Only pending requests can be deleted");
  }

  const { error } = await supabase
    .from("user_requests")
    .delete()
    .eq("id", requestId);

  if (error) {
    throw new Error(error.message || "Failed to delete request");
  }

  revalidatePath("/requests");
  revalidatePath("/admin/requests");

  return { success: true };
}

/* =========================================================
   ADMIN ACTIONS (Admin role or Top Management category)
   ========================================================= */

export interface GetAdminRequestsOptions {
  status?: RequestStatus | "all";
  request_type?: RequestType | "all";
  priority?: RequestPriority | "all";
  is_anonymous?: boolean | "all";
  search?: string;
  offset?: number;
  limit?: number;
}

/**
 * Fetches all requests with filters and joined requester details (for non-anonymous ones).
 */
export async function getAllRequestsAdmin(
  options: GetAdminRequestsOptions = {}
): Promise<{ requests: UserRequest[]; total: number; hasMore: boolean }> {
  await requireAdmin();

  const offset = options.offset ?? 0;
  const limit = options.limit ?? 50;

  let query = supabase
    .from("user_requests")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });

  if (options.status && options.status !== "all") {
    query = query.eq("status", options.status);
  }

  if (options.request_type && options.request_type !== "all") {
    query = query.eq("request_type", options.request_type);
  }

  if (options.priority && options.priority !== "all") {
    query = query.eq("priority", options.priority);
  }

  if (options.is_anonymous !== undefined && options.is_anonymous !== "all") {
    query = query.eq("is_anonymous", options.is_anonymous);
  }

  query = query.range(offset, offset + limit - 1);

  const { data: rows, count, error } = await query;

  if (error) {
    if (
      error.code === "PGRST116" ||
      error.message?.includes("relation \"public.user_requests\" does not exist") ||
      error.code === "42P01"
    ) {
      return { requests: [], total: 0, hasMore: false };
    }
    console.error("[GET_ALL_REQUESTS_ADMIN_ERROR]", error);
    throw new Error(error.message || "Failed to fetch admin requests");
  }

  const rawRows = rows || [];
  if (rawRows.length === 0) {
    return { requests: [], total: count || 0, hasMore: false };
  }

  // Gather user IDs for identified requests & responders
  const userIds = new Set<string>();
  rawRows.forEach((r: any) => {
    if (!r.is_anonymous && r.user_id) {
      userIds.add(r.user_id);
    }
    if (r.responded_by) {
      userIds.add(r.responded_by);
    }
  });

  const userMap = new Map<string, any>();
  if (userIds.size > 0) {
    const { data: users } = await supabase
      .from("User")
      .select("id, name, email, image, jobTitle, category")
      .in("id", Array.from(userIds));

    (users || []).forEach((u) => userMap.set(u.id, u));
  }

  const requests: UserRequest[] = rawRows.map((r: any) => ({
    id: r.id,
    subject: r.subject,
    description: r.description,
    request_type: r.request_type,
    priority: r.priority,
    status: r.status,
    is_anonymous: Boolean(r.is_anonymous),
    user_id: r.is_anonymous ? null : r.user_id,
    admin_response: r.admin_response,
    responded_by: r.responded_by,
    responded_at: r.responded_at,
    created_at: r.created_at,
    updated_at: r.updated_at,
    user: r.is_anonymous ? null : (userMap.get(r.user_id) || null),
    responder: r.responded_by ? (userMap.get(r.responded_by) || null) : null,
  }));

  const total = count || requests.length;
  const hasMore = offset + requests.length < total;

  return { requests, total, hasMore };
}

/**
 * Admin: Update status of a request.
 */
export async function adminUpdateRequestStatus(
  requestId: string,
  status: RequestStatus
): Promise<{ success: boolean }> {
  await requireAdmin();

  const { error } = await supabase
    .from("user_requests")
    .update({
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", requestId);

  if (error) {
    console.error("[ADMIN_UPDATE_STATUS_ERROR]", error);
    throw new Error(error.message || "Failed to update request status");
  }

  revalidatePath("/admin/requests");
  revalidatePath("/requests");
  return { success: true };
}

/**
 * Admin: Update priority of a request.
 */
export async function adminUpdateRequestPriority(
  requestId: string,
  priority: RequestPriority
): Promise<{ success: boolean }> {
  await requireAdmin();

  const { error } = await supabase
    .from("user_requests")
    .update({
      priority,
      updated_at: new Date().toISOString(),
    })
    .eq("id", requestId);

  if (error) {
    console.error("[ADMIN_UPDATE_PRIORITY_ERROR]", error);
    throw new Error(error.message || "Failed to update request priority");
  }

  revalidatePath("/admin/requests");
  revalidatePath("/requests");
  return { success: true };
}

/**
 * Admin: Add or update response to a request.
 */
export async function adminRespondToRequest(
  requestId: string,
  response: string,
  newStatus?: RequestStatus
): Promise<{ success: boolean }> {
  const admin = await requireAdmin();

  const updateData: any = {
    admin_response: response.trim(),
    responded_by: admin.id,
    responded_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (newStatus) {
    updateData.status = newStatus;
  }

  const { error } = await supabase
    .from("user_requests")
    .update(updateData)
    .eq("id", requestId);

  if (error) {
    console.error("[ADMIN_RESPOND_REQUEST_ERROR]", error);
    throw new Error(error.message || "Failed to save response");
  }

  revalidatePath("/admin/requests");
  revalidatePath("/requests");
  return { success: true };
}

/**
 * Admin: Delete a request.
 */
export async function adminDeleteRequest(requestId: string): Promise<{ success: boolean }> {
  await requireAdmin();

  const { error } = await supabase
    .from("user_requests")
    .delete()
    .eq("id", requestId);

  if (error) {
    console.error("[ADMIN_DELETE_REQUEST_ERROR]", error);
    throw new Error(error.message || "Failed to delete request");
  }

  revalidatePath("/admin/requests");
  revalidatePath("/requests");
  return { success: true };
}

/**
 * Returns statistics for request desk.
 */
export async function getRequestStats(): Promise<{
  total: number;
  pending: number;
  in_progress: number;
  resolved: number;
  rejected: number;
  anonymous: number;
}> {
  await requireAdmin();

  const { data, error } = await supabase
    .from("user_requests")
    .select("status, is_anonymous");

  if (error || !data) {
    return {
      total: 0,
      pending: 0,
      in_progress: 0,
      resolved: 0,
      rejected: 0,
      anonymous: 0,
    };
  }

  const stats = {
    total: data.length,
    pending: 0,
    in_progress: 0,
    resolved: 0,
    rejected: 0,
    anonymous: 0,
  };

  data.forEach((r: any) => {
    if (r.status === "pending") stats.pending++;
    else if (r.status === "in_progress") stats.in_progress++;
    else if (r.status === "resolved") stats.resolved++;
    else if (r.status === "rejected" || r.status === "closed") stats.rejected++;

    if (r.is_anonymous) stats.anonymous++;
  });

  return stats;
}

/**
 * Helper to check whether the currently logged-in user has admin permissions
 * for the User Requests module.
 */
export async function checkUserRequestAdminAccess(): Promise<boolean> {
  try {
    const user = await getCurrentUser();
    return isUserAdmin(user);
  } catch {
    return false;
  }
}
