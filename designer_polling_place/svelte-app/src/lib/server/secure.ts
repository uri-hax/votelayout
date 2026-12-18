export function ensureValidOrigin(request: Request) {
	const origin = request.headers.get("origin") ?? "";
	const allowedOrigins = [
		"http://localhost:5173",   // our dev URL
		"https://votelayout.app",
        "https://www.votelayout.app"
	];

	if (!allowedOrigins.includes(origin)) {
		console.error("Rejected POST from invalid origin:", origin);
		throw new Error("Forbidden: invalid origin.");
	}
}
