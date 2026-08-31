const baseUrl = process.env.ORANGEHRM_BASE_URL as string;
const clientId = process.env.ORANGEHRM_CLIENT_ID as string;
const clientSecret = process.env.ORANGEHRM_CLIENT_SECRET as string;

type TokenResponse = {
    access_token: string;
    token_type?: string;
    expires_in?: number;
    refresh_token?: string;
};

let cachedToken: { token: string; expiresAt: number } | null = null;
let cachedLeaves: { data: any; expiresAt: number } | null = null;

async function getOrangeAccessToken(): Promise<string> {
    if (!baseUrl || !clientId || !clientSecret) {
        throw new Error("Missing OrangeHRM OAuth environment variables.");
    }

    // Return cached token if still valid (with 60s buffer)
    if (cachedToken && Date.now() < cachedToken.expiresAt) {
        return cachedToken.token;
    }

    const tokenUrl = `${baseUrl}/oauth/issueToken`;

    const res = await fetch(tokenUrl, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
        },
        body: new URLSearchParams({
            grant_type: "client_credentials",
            client_id: clientId,
            client_secret: clientSecret,
        }),
        cache: "no-store",
    });

    const text = await res.text();

    if (!res.ok) {
        throw new Error(`Token error: ${res.status} - ${text}`);
    }

    const data = JSON.parse(text) as TokenResponse;

    if (!data.access_token) {
        throw new Error("OrangeHRM token response does not contain access_token.");
    }

    const ttlMs = ((data.expires_in || 3600) - 60) * 1000;
    cachedToken = {
        token: data.access_token,
        expiresAt: Date.now() + Math.max(ttlMs, 60000),
    };

    return data.access_token;
}

export async function getEmployeeLeaves() {
    // Check short-lived cache (60 seconds)
    if (cachedLeaves && Date.now() < cachedLeaves.expiresAt) {
        return cachedLeaves.data;
    }

    const accessToken = await getOrangeAccessToken();

    // Get today's date in YYYY-MM-DD format
    const today = new Date().toISOString().split('T')[0];

    const params = new URLSearchParams({
        employmentStatus: "",
        end: today,
        hide_leave_of_team_or_supervisor: "false",
        includePastEmployees: "false",
        includeSubordinates: "true",
        is_persisted: "true",
        location: "",
        month: "current-month",
        start: today,
        view: "month",
        year: "current-year"
    });

    const leavesUrl = `${baseUrl}/api/leaveEvents?${params.toString()}`;

    const res = await fetch(leavesUrl, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
        },
        cache: "no-store",
    });

    const text = await res.text();

    if (!res.ok) {
        throw new Error(`OrangeHRM error: ${res.status} - ${text}`);
    }

    const result = JSON.parse(text);
    cachedLeaves = {
        data: result,
        expiresAt: Date.now() + 60 * 1000, // 60s cache
    };

    return result;
}