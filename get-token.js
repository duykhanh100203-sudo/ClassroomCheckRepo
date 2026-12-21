const http = require("http");
const { google } = require("googleapis");

const CLIENT_ID = "949677744373-iqls7krrgg52efci1a2ujr0mus6hlgut.apps.googleusercontent.com";
const CLIENT_SECRET = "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";
const REDIRECT_URI = "http://localhost:3000";

const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: [
    "https://www.googleapis.com/auth/classroom.courses.readonly",
    "https://www.googleapis.com/auth/classroom.coursework.students.readonly",
    "https://www.googleapis.com/auth/classroom.rosters.readonly",
  ],
});

console.log("\n1. Copy link dưới đây dán vào trình duyệt và đăng nhập:\n");
console.log(authUrl);

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, REDIRECT_URI);
    const code = url.searchParams.get("code");
    if (!code) return res.end("Dang cho ma xac thuc...");

    const { tokens } = await oauth2Client.getToken(code);
    res.end("Thanh cong! Ban co the dong tab nay va quay lai Terminal.");
    server.close();

    console.log("\n=== GOOGLE_REFRESH_TOKEN (COPY DONG DUOI) ===");
    console.log(tokens.refresh_token);

    // Test gọi thẳng Classroom API bằng đúng Refresh Token vừa lấy
    oauth2Client.setCredentials({ refresh_token: tokens.refresh_token });
    const classroom = google.classroom({ version: "v1", auth: oauth2Client });
    const coursesRes = await classroom.courses.list({ courseStates: ["ACTIVE"] });

    console.log("\n=== TEST THANH CONG! DANH SACH LOP HOC ===");
    (coursesRes.data.courses || []).forEach((c) => {
      console.log(`- ${c.name} | ID: ${c.id}`);
    });
  } catch (err) {
    console.error("Lỗi:", err);
    res.end("Co loi xay ra, xem Terminal.");
    server.close();
  }
});

server.listen(3000, () => {
  console.log("\nĐang chờ đăng nhập tại http://localhost:3000 ...");
});