import { getUsers, hashPassword, signToken } from "@/lib/adminAuth";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { email, username, password } = req.body;
    const identifier = String(email || username || "").trim();

    if (!identifier || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const users = getUsers();
    const user = users.find(
      (u) =>
        (u.email && u.email.toLowerCase() === identifier.toLowerCase()) ||
        (u.username && u.username.toLowerCase() === identifier.toLowerCase())
    );

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const hash = hashPassword(password, user.salt);
    if (hash !== user.passwordHash) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      token,
      user: {
        username: user.username,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login API Error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
