import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';
import LiveClass from '../models/LiveClass.js';
import StudyMaterial from '../models/StudyMaterial.js';
import OnlineTest from '../models/OnlineTest.js';
import Notice from '../models/Notice.js';
import Notification from '../models/Notification.js';


const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB for seeding...');

    await Promise.all([
      User.deleteMany({}),
      LiveClass.deleteMany({}),
      StudyMaterial.deleteMany({}),
      OnlineTest.deleteMany({}),
      Notice.deleteMany({}),
      Notification.deleteMany({}),
    ]);

    const teacher1 = await User.create({
      name: 'Prof. Rajesh Sharma',
      email: 'rajesh@suryaeducation.com',
      phone: '9876543210',
      password: 'Password@123',
      role: 'teacher',
      teacherId: 'TCH101',
      subjects: ['Mathematics', 'Physics'],
    });

    const teacher2 = await User.create({
      name: 'Dr. Priya Verma',
      email: 'priya@suryaeducation.com',
      phone: '9876543211',
      password: 'Password@123',
      role: 'teacher',
      teacherId: 'TCH102',
      subjects: ['Chemistry', 'Biology'],
    });

    const student10A = await User.create({
      name: 'Aarav Patel',
      email: 'aarav@suryaeducation.com',
      phone: '9876543220',
      password: 'Password@123',
      role: 'student',
      studentId: 'STU1001',
      grade: '10',
      section: 'A',
    });

    await User.create({
      name: 'Ananya Gupta',
      email: 'ananya@suryaeducation.com',
      phone: '9876543221',
      password: 'Password@123',
      role: 'student',
      studentId: 'STU1002',
      grade: '10',
      section: 'A',
    });

    await User.create({
      name: 'Rohan Kumar',
      email: 'rohan@suryaeducation.com',
      phone: '9876543222',
      password: 'Password@123',
      role: 'student',
      studentId: 'STU0901',
      grade: '9',
      section: 'A',
    });

    const now = new Date();
    const in2Hours = new Date(now.getTime() + 2 * 3600 * 1000);
    const in3Hours = new Date(now.getTime() + 3 * 3600 * 1000);
    const tomorrow = new Date(now.getTime() + 24 * 3600 * 1000);
    const tomorrowEnd = new Date(tomorrow.getTime() + 3600 * 1000);

    await LiveClass.create([
      {
        title: 'Quadratic Equations & Roots',
        description: 'Solving quadratic equations using factorization and quadratic formula.',
        teacherId: teacher1._id,
        grade: '10',
        subject: 'Mathematics',
        meetLink: 'https://meet.google.com/surya-math-10a',
        startTime: in2Hours,
        endTime: in3Hours,
        platform: 'google_meet',
        additionalInstructions: 'Keep NCERT Chapter 4 open.',
      },
      {
        title: 'Laws of Motion',
        description: 'Newton’s three laws of motion with real-world examples.',
        teacherId: teacher1._id,
        grade: '9',
        subject: 'Physics',
        meetLink: 'https://meet.google.com/surya-phys-9a',
        startTime: tomorrow,
        endTime: tomorrowEnd,
        platform: 'google_meet',
      },
    ]);

    await StudyMaterial.create([
      {
        title: 'Quadratic Equations Complete Notes',
        description: 'Comprehensive handwritten notes with solved examples.',
        teacherId: teacher1._id,
        grade: '10',
        section: 'A',
        subject: 'Mathematics',
        chapter: 'Chapter 4: Quadratic Equations',
        materialType: 'notes',
        fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        fileType: 'pdf',
      },
      {
        title: 'Chemical Reactions Worksheet',
        description: 'Practice balancing equations for Class 10.',
        teacherId: teacher2._id,
        grade: '10',
        section: 'ALL',
        subject: 'Chemistry',
        chapter: 'Chapter 1: Chemical Reactions',
        materialType: 'assignment',
        fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        fileType: 'pdf',
      },
    ]);

    await OnlineTest.create({
      title: 'Mathematics Unit Test 1',
      description: 'Covers Quadratic Equations and Linear Equations.',
      teacherId: teacher1._id,
      grade: '10',
      section: 'A',
      subject: 'Mathematics',
      totalMarks: 10,
      passingMarks: 4,
      duration: 30,
      startTime: now,
      endTime: tomorrow,
      status: 'published',
      instructions: 'Answer all questions carefully. Auto-submits when timer ends.',
      questions: [
        {
          type: 'mcq',
          questionText: 'What is the standard form of a quadratic equation?',
          marks: 5,
          options: [
            { text: 'ax + b = 0', isCorrect: false },
            { text: 'ax² + bx + c = 0 (a ≠ 0)', isCorrect: true },
            { text: 'ax³ + bx = 0', isCorrect: false },
            { text: 'a/x + b = 0', isCorrect: false },
          ],
        },
        {
          type: 'true_false',
          questionText: 'A quadratic equation always has at most two real roots.',
          marks: 5,
          correctAnswer: 'true',
        },
      ],
    });

    await Notice.create([
      {
        title: 'Half-Yearly Examination Timetable',
        description: 'The half-yearly examinations will commence from next Monday.',
        category: 'examination',
        teacherId: teacher1._id,
        targetGrades: ['10'],
        targetSections: ['ALL'],
        priority: 'urgent',
        isPinned: true,
      },
      {
        title: 'Science Exhibition Registration',
        description: 'Interested students from Classes 6 to 12 can submit their project titles by Friday.',
        category: 'events',
        teacherId: teacher2._id,
        targetGrades: ['ALL'],
        targetSections: ['ALL'],
        priority: 'medium',
      },
    ]);

    await Notification.create({
      userId: student10A._id,
      title: '🎓 Welcome to Surya Education',
      message: 'Your Class 10-A dashboard is ready. Check your upcoming live classes and tests!',
      type: 'account',
    });

    console.log('\n🎉 Seed completed successfully!');
    console.log('Teacher Login: rajesh@suryaeducation.com / Password@123');
    console.log('Student 10-A Login: aarav@suryaeducation.com / Password@123');
    console.log('Student 9-A Login: rohan@suryaeducation.com / Password@123\n');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error);
    process.exit(1);
  }
};

seedDatabase();
