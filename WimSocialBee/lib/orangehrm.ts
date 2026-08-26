const baseUrl = process.env.ORANGEHRM_BASE_URL as string;
const clientId = process.env.ORANGEHRM_CLIENT_ID as string;
const clientSecret = process.env.ORANGEHRM_CLIENT_SECRET as string;

type TokenResponse = {
    access_token: string;
    token_type?: string;
    expires_in?: number;
    refresh_token?: string;
};

async function getOrangeAccessToken(): Promise<string> {
    if (!baseUrl || !clientId || !clientSecret) {
        throw new Error("Missing OrangeHRM OAuth environment variables.");
    }
    const tokenUrl = `${baseUrl}/oauth/issueToken`;

    console.log("TOKEN URL =", tokenUrl);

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
    console.log("TOKEN RESPONSE STATUS =", res.status);
    console.log("TOKEN RESPONSE BODY =", text);

    if (!res.ok) {
        throw new Error(`Token error: ${res.status} - ${text}`);
    }

    const data = JSON.parse(text) as TokenResponse;

    if (!data.access_token) {
        throw new Error("OrangeHRM token response does not contain access_token.");
    }

    return data.access_token;
}

export async function getEmployeeLeaves() {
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
    console.log("LEAVES URL =", leavesUrl);

    const res = await fetch(leavesUrl, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
        },
        cache: "no-store",
    });

    const text = await res.text();
    console.log("LEAVES RESPONSE STATUS =", res.status);
    // Be careful with logging potentially large responses in production, but keeping it for now
    // console.log("LEAVES RESPONSE BODY =", text);

    if (!res.ok) {
        throw new Error(`OrangeHRM error: ${res.status} - ${text}`);
    }

    return JSON.parse(text);
}