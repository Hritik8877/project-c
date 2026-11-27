import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: parseInt(process.env.EMAIL_PORT),
  secure: process.env.EMAIL_PORT === '465',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
      text: text || '',
    });
    console.log(`Email sent: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error('Email send error:', error);
    throw error;
  }
};

export const sendPasswordResetEmail = async (email, name, resetUrl) => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #3730A3, #4F46E5); padding: 40px; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 28px; }
        .body { padding: 40px; }
        .btn { display: inline-block; padding: 14px 32px; background: #4F46E5; color: white; text-decoration: none; border-radius: 8px; font-size: 16px; font-weight: bold; margin: 20px 0; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; background: #f9f9f9; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header"><h1>🎓 Surya Education</h1></div>
        <div class="body">
          <h2>Password Reset Request</h2>
          <p>Hi <strong>${name}</strong>,</p>
          <p>We received a request to reset your password. Click the button below to set a new password:</p>
          <a href="${resetUrl}" class="btn">Reset Password</a>
          <p>This link expires in <strong>10 minutes</strong>.</p>
          <p>If you didn't request this, please ignore this email.</p>
        </div>
        <div class="footer"><p>© 2024 Surya Education. All rights reserved.</p></div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject: 'Password Reset - Surya Education',
    html,
    text: `Reset your password: ${resetUrl}`,
  });
};

export const sendWelcomeEmail = async (email, name, role) => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; background: #f4f4f4; }
        .container { max-width: 600px; margin: 40px auto; background: #fff; border-radius: 12px; overflow: hidden; }
        .header { background: linear-gradient(135deg, #3730A3, #4F46E5); padding: 40px; text-align: center; }
        .header h1 { color: white; margin: 0; }
        .body { padding: 40px; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; background: #f9f9f9; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header"><h1>🎓 Welcome to Surya Education!</h1></div>
        <div class="body">
          <h2>Hello, ${name}!</h2>
          <p>Welcome to Surya Education. Your account has been created as a <strong>${role}</strong>.</p>
        </div>
        <div class="footer"><p>© 2024 Surya Education. All rights reserved.</p></div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: email,
    subject: 'Welcome to Surya Education!',
    html,
  });
};
