require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());

// ✅ Serve static files from "edulms" (not "public")
app.use(express.static(path.join(__dirname, 'edulms')));

// PORT and MONGO_URI fallback - CHANGED TO 3000
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/eduhub';

// Fix Mongoose warning
mongoose.set('strictQuery', false);

// Mongoose connect
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });

// Schemas & Models
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: String,
  role: { type: String, enum: ['student', 'teacher'], default: 'student' },
  passwordHash: { type: String, required: true },
  fullName: String,
  dateOfBirth: String,
  gender: String,
  fatherName: String,
  motherName: String,
  address: String,
  district: String,
  state: String,
  profilePicture: String,
  joinDate: { type: Date, default: Date.now }
}, { timestamps: true });

const courseSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  teacher: { type: String, required: true },
  code: String,
  credits: Number,
  duration: Number,
  studentsEnrolled: { type: Number, default: 0 }
}, { timestamps: true });

const enrollmentSchema = new mongoose.Schema({
  username: String,
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  enrollmentDate: { type: Date, default: Date.now }
}, { timestamps: true });

const assignmentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  course: String,
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  description: String,
  dueDate: String,
  maxGrade: Number,
  teacher: String,
  submissions: { type: Number, default: 0 },
  graded: { type: Number, default: 0 }
}, { timestamps: true });

const submissionSchema = new mongoose.Schema({
  assignmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment' },
  student: String,
  submission: String,
  submittedDate: String,
  grade: Number,
  feedback: String,
  gradedDate: String,
  status: { type: String, enum: ['submitted', 'graded'], default: 'submitted' }
}, { timestamps: true });

const materialSchema = new mongoose.Schema({
  title: String,
  type: String,
  uploader: String,
  date: String,
  filename: String,
  course: String,
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' }
}, { timestamps: true });

const attendanceSchema = new mongoose.Schema({
  date: String,
  course: String,
  courseId: String,
  status: String,
  postedBy: String,
  student: String
}, { timestamps: true });

const timetableSchema = new mongoose.Schema({
  day: String,
  time: String,
  course: String,
  teacher: String,
  room: String
}, { timestamps: true });

// ✅ PYP Schema
const pypSchema = new mongoose.Schema({
  title: { type: String, required: true },
  course: String,
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  year: Number,
  fileName: String,
  fileSize: String,
  uploadedBy: String,
  uploadedAt: { type: Date, default: Date.now },
  downloads: { type: Number, default: 0 }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
const Course = mongoose.model('Course', courseSchema);
const Enrollment = mongoose.model('Enrollment', enrollmentSchema);
const Assignment = mongoose.model('Assignment', assignmentSchema);
const Submission = mongoose.model('Submission', submissionSchema);
const Material = mongoose.model('Material', materialSchema);
const Attendance = mongoose.model('Attendance', attendanceSchema);
const Timetable = mongoose.model('Timetable', timetableSchema);
const PYP = mongoose.model('PYP', pypSchema); // ✅ PYP Model

// --------------------- ROUTES ---------------------

// Health check
app.get('/api/health', (req, res) =>
  res.json({ status: 'ok', university: 'Mohan Babu University' })
);

// --------------------- AUTH ---------------------
app.post('/api/signup', async (req, res) => {
  try {
    const { username, email, role, password, fullName, dateOfBirth, gender, fatherName, motherName, address, district, state, profilePicture } = req.body;
    if (!username || !password || !role)
      return res.status(400).json({ message: 'Missing fields' });

    const existing = await User.findOne({ username });
    if (existing)
      return res.status(400).json({ message: 'Username already exists' });

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = new User({
      username,
      email,
      role,
      passwordHash,
      fullName,
      dateOfBirth,
      gender,
      fatherName,
      motherName,
      address,
      district,
      state,
      profilePicture
    });
    await user.save();

    res.json({
      message: 'User created successfully',
      user: {
        username: user.username,
        role: user.role,
        email: user.email,
        fullName: user.fullName,
        profilePicture: user.profilePicture
      }
    });
  } catch (err) {
    console.error(err);
    if (err.code === 11000)
      return res.status(400).json({ message: 'Username already exists' });
    res.status(500).json({ message: 'Signup failed' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ message: 'Missing credentials' });

    let user =
      (await User.findOne({ username })) ||
      (await User.findOne({ email: username }));
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

    res.json({
      message: 'Login successful',
      user: {
        username: user.username,
        role: user.role,
        email: user.email,
        fullName: user.fullName,
        dateOfBirth: user.dateOfBirth,
        gender: user.gender,
        fatherName: user.fatherName,
        motherName: user.motherName,
        address: user.address,
        district: user.district,
        state: user.state,
        profilePicture: user.profilePicture,
        joinDate: user.joinDate
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Login failed' });
  }
});

// --------------------- PROFILE ---------------------
app.get('/api/profile/:username', async (req, res) => {
  try {
    const username = req.params.username;
    const user = await User.findOne({ username });
    if (!user) return res.status(404).json({ message: 'User not found' });

    res.json({
      fullName: user.fullName,
      dateOfBirth: user.dateOfBirth,
      gender: user.gender,
      fatherName: user.fatherName,
      motherName: user.motherName,
      address: user.address,
      district: user.district,
      state: user.state,
      email: user.email,
      username: user.username,
      profilePicture: user.profilePicture,
      joinDate: user.joinDate
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch profile failed' });
  }
});

app.put('/api/profile/:username', async (req, res) => {
  try {
    const username = req.params.username;
    const updateData = req.body;

    const user = await User.findOneAndUpdate({ username }, updateData, { new: true });
    if (!user) return res.status(404).json({ message: 'User not found' });

    res.json({ message: 'Profile updated successfully', user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Profile update failed' });
  }
});

// --------------------- COURSES ---------------------
app.post('/api/courses', async (req, res) => {
  try {
    const { title, description, teacher, code, credits, duration } = req.body;
    if (!title || !teacher)
      return res.status(400).json({ message: 'Missing fields' });

    const course = new Course({ 
      title, 
      description, 
      teacher, 
      code, 
      credits, 
      duration: duration || 12 
    });
    await course.save();
    res.json({ message: 'Course created', course });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Course creation failed' });
  }
});

app.get('/api/courses', async (req, res) => {
  try {
    const courses = await Course.find().sort({ createdAt: -1 });
    res.json(courses);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch courses failed' });
  }
});

// Get available courses (not enrolled by student)
app.get('/api/courses/available', async (req, res) => {
  try {
    const courses = await Course.find().sort({ createdAt: -1 });
    res.json(courses);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch available courses failed' });
  }
});

// Get teacher's courses
app.get('/api/courses/teacher/:teacher', async (req, res) => {
  try {
    const teacher = req.params.teacher;
    const courses = await Course.find({ teacher }).sort({ createdAt: -1 });
    
    // Add enrollment counts
    const coursesWithEnrollments = await Promise.all(
      courses.map(async (course) => {
        const enrollmentCount = await Enrollment.countDocuments({ courseId: course._id });
        return {
          ...course.toObject(),
          studentsEnrolled: enrollmentCount
        };
      })
    );
    
    res.json(coursesWithEnrollments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch teacher courses failed' });
  }
});

// --------------------- ENROLLMENTS ---------------------
app.post('/api/enroll', async (req, res) => {
  try {
    const { username, courseId } = req.body;
    if (!username || !courseId)
      return res.status(400).json({ message: 'Missing fields' });

    const exists = await Enrollment.findOne({ username, courseId });
    if (exists) return res.status(400).json({ message: 'Already enrolled' });

    const enrollment = new Enrollment({ username, courseId });
    await enrollment.save();
    
    // Update course enrollment count
    await Course.findByIdAndUpdate(courseId, { $inc: { studentsEnrolled: 1 } });
    
    res.json({ message: 'Enrolled successfully', enrollment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Enrollment failed' });
  }
});

// New enrollment endpoint matching frontend
app.post('/api/enrollments', async (req, res) => {
  try {
    const { student, courseId, enrollmentDate } = req.body;
    if (!student || !courseId)
      return res.status(400).json({ message: 'Missing fields' });

    const exists = await Enrollment.findOne({ username: student, courseId });
    if (exists) return res.status(400).json({ message: 'Already enrolled' });

    const enrollment = new Enrollment({ 
      username: student, 
      courseId, 
      enrollmentDate: enrollmentDate || new Date() 
    });
    await enrollment.save();
    
    // Update course enrollment count
    await Course.findByIdAndUpdate(courseId, { $inc: { studentsEnrolled: 1 } });
    
    res.json({ message: 'Enrolled successfully', enrollment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Enrollment failed' });
  }
});

app.get('/api/enrollments/:username', async (req, res) => {
  try {
    const username = req.params.username;
    const enrollments = await Enrollment.find({ username }).populate('courseId');
    const courses = enrollments
      .filter(e => e.courseId)
      .map(e => {
        const c = e.courseId;
        return {
          _id: c._id,
          title: c.title,
          description: c.description,
          teacher: c.teacher,
          code: c.code,
          credits: c.credits,
          duration: c.duration,
          enrollmentDate: e.enrollmentDate
        };
      });
    res.json(courses);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch enrollments failed' });
  }
});

// Get enrollments for a specific course (for teachers)
app.get('/api/enrollments/course/:courseId', async (req, res) => {
  try {
    const courseId = req.params.courseId;
    const enrollments = await Enrollment.find({ courseId }).sort({ enrollmentDate: -1 });
    res.json(enrollments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch course enrollments failed' });
  }
});

// --------------------- ASSIGNMENTS ---------------------
app.post('/api/assignments', async (req, res) => {
  try {
    const { title, course, courseId, description, dueDate, maxGrade, teacher } = req.body;
    if (!title || !course || !teacher)
      return res.status(400).json({ message: 'Missing fields' });

    const assignment = new Assignment({ 
      title, 
      course, 
      courseId, 
      description, 
      dueDate, 
      maxGrade: maxGrade || 100, 
      teacher 
    });
    await assignment.save();
    res.json({ message: 'Assignment created', assignment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Assignment creation failed' });
  }
});

app.get('/api/assignments', async (req, res) => {
  try {
    const assignments = await Assignment.find().sort({ createdAt: -1 });
    res.json(assignments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch assignments failed' });
  }
});

// Get assignments for a specific student
app.get('/api/assignments/student/:username', async (req, res) => {
  try {
    const username = req.params.username;
    
    // Get all assignments
    const assignments = await Assignment.find().sort({ dueDate: 1 });
    
    // Get student's submissions to determine status
    const submissions = await Submission.find({ student: username });
    
    const assignmentsWithStatus = assignments.map(assignment => {
      const submission = submissions.find(sub => sub.assignmentId.toString() === assignment._id.toString());
      
      let status = 'pending';
      let grade = null;
      
      if (submission) {
        status = submission.grade !== undefined ? 'graded' : 'submitted';
        grade = submission.grade;
      }
      
      return {
        ...assignment.toObject(),
        status,
        grade
      };
    });
    
    res.json(assignmentsWithStatus);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch student assignments failed' });
  }
});

// Get assignments for a specific teacher
app.get('/api/assignments/teacher/:teacher', async (req, res) => {
  try {
    const teacher = req.params.teacher;
    const assignments = await Assignment.find({ teacher }).sort({ dueDate: 1 });
    
    // Add submission and grading stats
    const assignmentsWithStats = await Promise.all(
      assignments.map(async (assignment) => {
        const submissionCount = await Submission.countDocuments({ assignmentId: assignment._id });
        const gradedCount = await Submission.countDocuments({ 
          assignmentId: assignment._id, 
          grade: { $exists: true } 
        });
        
        return {
          ...assignment.toObject(),
          submissions: submissionCount,
          graded: gradedCount
        };
      })
    );
    
    res.json(assignmentsWithStats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch teacher assignments failed' });
  }
});

// --------------------- SUBMISSIONS ---------------------
app.post('/api/submissions', async (req, res) => {
  try {
    const { assignmentId, student, submission, submittedDate } = req.body;
    if (!assignmentId || !student || !submission)
      return res.status(400).json({ message: 'Missing fields' });

    // Check if already submitted
    const existing = await Submission.findOne({ assignmentId, student });
    if (existing) return res.status(400).json({ message: 'Already submitted' });

    const newSubmission = new Submission({ 
      assignmentId, 
      student, 
      submission, 
      submittedDate: submittedDate || new Date().toISOString().split('T')[0],
      status: 'submitted'
    });
    await newSubmission.save();
    
    // Update assignment submission count
    await Assignment.findByIdAndUpdate(assignmentId, { $inc: { submissions: 1 } });
    
    res.json({ message: 'Submission created', submission: newSubmission });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Submission creation failed' });
  }
});

app.get('/api/submissions', async (req, res) => {
  try {
    const submissions = await Submission.find().populate('assignmentId').sort({ createdAt: -1 });
    res.json(submissions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch submissions failed' });
  }
});

app.get('/api/submissions/:username', async (req, res) => {
  try {
    const username = req.params.username;
    const submissions = await Submission.find({ student: username }).populate('assignmentId').sort({ createdAt: -1 });
    res.json(submissions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch user submissions failed' });
  }
});

// Get submissions for a specific assignment
app.get('/api/submissions/assignment/:assignmentId', async (req, res) => {
  try {
    const assignmentId = req.params.assignmentId;
    const submissions = await Submission.find({ assignmentId }).populate('assignmentId').sort({ submittedDate: -1 });
    res.json(submissions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch assignment submissions failed' });
  }
});

// Get specific submission by ID
app.get('/api/submissions/id/:submissionId', async (req, res) => {
  try {
    const submissionId = req.params.submissionId;
    const submission = await Submission.findById(submissionId).populate('assignmentId');
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    
    res.json(submission);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch submission failed' });
  }
});

// Grade submission
app.put('/api/submissions/:submissionId/grade', async (req, res) => {
  try {
    const submissionId = req.params.submissionId;
    const { grade, feedback, status } = req.body;
    
    if (grade === undefined)
      return res.status(400).json({ message: 'Grade is required' });

    const submission = await Submission.findById(submissionId);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });

    submission.grade = grade;
    submission.feedback = feedback || '';
    submission.status = status || 'graded';
    submission.gradedDate = new Date().toISOString().split('T')[0];
    
    await submission.save();

    res.json({ message: 'Grade submitted successfully', submission });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Grade submission failed' });
  }
});

// --------------------- GRADES ---------------------
app.post('/api/grades', async (req, res) => {
  try {
    const { submissionId, grade, feedback, gradedDate } = req.body;
    if (!submissionId || grade === undefined)
      return res.status(400).json({ message: 'Missing fields' });

    const submission = await Submission.findById(submissionId);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });

    submission.grade = grade;
    submission.feedback = feedback;
    submission.gradedDate = gradedDate || new Date().toISOString().split('T')[0];
    submission.status = 'graded';
    await submission.save();

    // Update assignment graded count
    await Assignment.findByIdAndUpdate(submission.assignmentId, { $inc: { graded: 1 } });

    res.json({ message: 'Grade submitted', submission });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Grade submission failed' });
  }
});

// --------------------- MATERIALS ---------------------
app.post('/api/materials', async (req, res) => {
  try {
    const { title, type, uploader, date, filename, course, courseId } = req.body;
    if (!title || !uploader)
      return res.status(400).json({ message: 'Missing fields' });

    const material = new Material({ title, type, uploader, date, filename, course, courseId });
    await material.save();
    res.json({ message: 'Material uploaded', material });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Material upload failed' });
  }
});

app.get('/api/materials', async (req, res) => {
  try {
    const materials = await Material.find().sort({ createdAt: -1 });
    res.json(materials);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch materials failed' });
  }
});

// --------------------- ATTENDANCE ---------------------
app.post('/api/attendance', async (req, res) => {
  try {
    const { date, course, courseId, status, postedBy, student } = req.body;
    if (!date || !course || !status || !student)
      return res.status(400).json({ message: 'Missing fields' });

    const attendance = new Attendance({ date, course, courseId, status, postedBy, student });
    await attendance.save();
    res.json({ message: 'Attendance posted', attendance });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Attendance posting failed' });
  }
});

app.get('/api/attendance/:username', async (req, res) => {
  try {
    const username = req.params.username;
    const attendance = await Attendance.find({ student: username }).sort({ date: -1 });

    if (attendance.length === 0) {
      // demo data
      const demoAttendance = [
        { date: '2023-11-02', status: 'present', course: 'Mathematics' },
        { date: '2023-11-03', status: 'present', course: 'Physics' },
        { date: '2023-11-05', status: 'holiday', course: 'All' },
        { date: '2023-11-06', status: 'present', course: 'Chemistry' },
        { date: '2023-11-15', status: 'absent', course: 'Mathematics' }
      ];
      return res.json(demoAttendance);
    }

    res.json(attendance);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch attendance failed' });
  }
});

// ✅ --------------------- PYP ROUTES ---------------------

// Create new PYP
app.post('/api/pyps', async (req, res) => {
  try {
    const { title, course, courseId, year, fileName, fileSize, uploadedBy } = req.body;
    if (!title || !course || !year || !uploadedBy)
      return res.status(400).json({ message: 'Missing required fields' });

    const pyp = new PYP({ 
      title, 
      course, 
      courseId, 
      year, 
      fileName, 
      fileSize, 
      uploadedBy 
    });
    await pyp.save();
    
    res.json({ message: 'Previous year paper uploaded successfully', pyp });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'PYP upload failed' });
  }
});

// Get all PYPs
app.get('/api/pyps', async (req, res) => {
  try {
    const pyps = await PYP.find().sort({ year: -1, createdAt: -1 });
    res.json(pyps);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch PYPs failed' });
  }
});

// Get PYPs by teacher
app.get('/api/pyps/teacher/:teacher', async (req, res) => {
  try {
    const teacher = req.params.teacher;
    const pyps = await PYP.find({ uploadedBy: teacher }).sort({ year: -1, createdAt: -1 });
    res.json(pyps);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch teacher PYPs failed' });
  }
});

// Get PYP by ID
app.get('/api/pyps/:id', async (req, res) => {
  try {
    const pypId = req.params.id;
    const pyp = await PYP.findById(pypId);
    if (!pyp) return res.status(404).json({ message: 'PYP not found' });
    
    res.json(pyp);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Fetch PYP failed' });
  }
});

// Update PYP download count
app.put('/api/pyps/:id/download', async (req, res) => {
  try {
    const pypId = req.params.id;
    const pyp = await PYP.findByIdAndUpdate(
      pypId, 
      { $inc: { downloads: 1 } }, 
      { new: true }
    );
    
    if (!pyp) return res.status(404).json({ message: 'PYP not found' });
    
    res.json({ message: 'Download count updated', pyp });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Update download count failed' });
  }
});

// Delete PYP
app.delete('/api/pyps/:id', async (req, res) => {
  try {
    const pypId = req.params.id;
    const pyp = await PYP.findByIdAndDelete(pypId);
    
    if (!pyp) return res.status(404).json({ message: 'PYP not found' });
    
    res.json({ message: 'PYP deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Delete PYP failed' });
  }
});

// --------------------- FRONTEND SERVE ---------------------
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'edulms', 'index.html'));
});

// --------------------- START SERVER ---------------------
app.listen(PORT, () => {
  console.log(`🚀 Mohan Babu University LMS running on http://localhost:${PORT}`);
});