const { google } = require("googleapis");
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

// 1. Kết nối Firebase Firestore bằng Service Account từ GitHub Secrets
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
initializeApp({
  credential: cert(serviceAccount),
});
const db = getFirestore();

// 2. Kết nối Google Classroom API
const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET
);
oauth2Client.setCredentials({
  refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
});
const classroom = google.classroom({ version: "v1", auth: oauth2Client });

async function main() {
  const courseId = "ID_LOP_HOC_CUA_BAN"; // Thay bằng ID lớp của bạn

  // Lấy bài tập mới nhất
  const workRes = await classroom.courses.courseWork.list({ courseId, pageSize: 5 });
  const latestWork = (workRes.data.courseWork || [])[0];
  if (!latestWork) {
    console.log("Lớp chưa có bài tập nào.");
    return;
  }

  // Lấy danh sách học viên (Map userId -> Họ tên)
  const studentsRes = await classroom.courses.students.list({ courseId });
  const studentMap = {};
  (studentsRes.data.students || []).forEach((s) => {
    studentMap[s.userId] = s.profile.name.fullName;
  });

  // Lọc học viên chưa nộp
  const subRes = await classroom.courses.courseWork.studentSubmissions.list({
    courseId,
    courseWorkId: latestWork.id,
  });
  const missingStudents = (subRes.data.studentSubmissions || [])
    .filter((sub) => sub.state !== "TURNED_IN" && sub.state !== "RETURNED")
    .map((sub) => studentMap[sub.userId] || sub.userId);

  // 3. Lưu kết quả vào Firestore
  await db.collection("classroom_checks").doc(latestWork.id).set({
    courseId,
    assignmentTitle: latestWork.title,
    missingCount: missingStudents.length,
    missingStudents,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  console.log(`Đã cập nhật Firestore: ${latestWork.title} (${missingStudents.length} chưa nộp)`);
}

main().catch((err) => {
  console.error("Lỗi chạy bot:", err);
  process.exit(1);
});