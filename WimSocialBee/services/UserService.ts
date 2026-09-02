import { User } from "@/types/types";
import {
    getUsers,
    getUserById,
    getUserByEmail,
    getUserPrivacySettingsForUser,
    updateUser,
    deleteUser,
    getCurrentUser,
    createUser
} from "@/actions/user";

class UserService {
    async getAllUsers(): Promise<User[]> {
        return await getUsers();
    }

    async getUserById(id: string): Promise<User | null> {
        return await getUserById(id);
    }

    async getUserByEmail(email: string): Promise<User | null> {
        return await getUserByEmail(email);
    }

    async getUserPrivacySettingsForUser(userId: string): Promise<{ show_online_status: boolean; show_last_active: boolean }> {
        return await getUserPrivacySettingsForUser(userId);
    }

    async createUser(userData: Omit<User, "id" | "createdAt"> & { password?: string }): Promise<User> {
        return await createUser({
            email: userData.email,
            name: userData.name,
            role: userData.role,
            jobTitle: userData.jobTitle,
            image: userData.avatar,
            category: userData.category || "Public",
            password: userData.password,
        });
    }

    async updateUser(id: string, updates: Partial<User>): Promise<User | null> {
        // Map partial updates to the expected format in server action
        const result = await updateUser(id, {
            name: updates.name,
            email: updates.email,
            role: updates.role,
            jobTitle: updates.jobTitle,
            image: updates.avatar,
            category: updates.category,
        });
        return result || null;
    }

    async deleteUser(id: string): Promise<boolean> {
        try {
            await deleteUser(id);
            return true;
        } catch (error) {
            console.error("Failed to delete user:", error);
            return false;
        }
    }

    async getCurrentUser(): Promise<User | null> {
        return await getCurrentUser();
    }

    // Deprecated or mapped methods
    async logout(): Promise<void> {
        // Logout is handled by auth.ts signOut
        console.warn("UserService.logout is deprecated. Use signOut from auth.ts");
    }
}

export const userService = new UserService();
