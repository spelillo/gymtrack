import nodemailer from 'nodemailer';

// Create Gmail transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_EMAIL,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

// Verify transporter connection on startup
transporter.verify((error: any, success: any) => {
  if (error) {
    console.error('Gmail transporter verification failed:', error);
  } else {
    console.log('Gmail transporter ready for sending emails');
  }
});

// Send recovery ID for password reset
export async function sendRecoveryIdEmail(email: string, username: string, recoveryId: string): Promise<boolean> {
  try {
    const mailOptions = {
      from: process.env.GMAIL_EMAIL,
      to: email,
      subject: 'LifeBud - Password Recovery ID',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #059669; margin: 0;">LifeBud</h1>
            <p style="color: #666; margin: 5px 0;">Fitness Tracking Made Simple</p>
          </div>
          
          <div style="background: #f8f9fa; padding: 30px; border-radius: 10px; border-left: 4px solid #059669;">
            <h2 style="color: #333; margin-top: 0;">Password Recovery ID</h2>
            <p>Hello ${username}!</p>
            <p>Here is your recovery ID to reset your password:</p>
            
            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center;">
              <p style="margin: 0; font-size: 24px; font-weight: bold; color: #059669; font-family: monospace;">${recoveryId}</p>
            </div>
            
            <p>Enter this recovery ID on the password reset page to proceed with changing your password.</p>
            <p>If you didn't request this recovery ID, please ignore this email.</p>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="color: #666; font-size: 14px;">
              This email was sent by LifeBud. If you need help, contact support at lifebud001@gmail.com
            </p>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    console.log(`Recovery ID email sent successfully to ${email}`);
    return true;
  } catch (error) {
    console.error('Failed to send recovery ID email:', error);
    return false;
  }
}

// Send username recovery email (not currently used but kept for potential future use)
export async function sendForgotUsernameEmail(email: string, username: string): Promise<boolean> {
  try {
    const mailOptions = {
      from: process.env.GMAIL_EMAIL,
      to: email,
      subject: 'LifeBud - Username Recovery',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #059669; margin: 0;">LifeBud</h1>
            <p style="color: #666; margin: 5px 0;">Fitness Tracking Made Simple</p>
          </div>
          
          <div style="background: #f8f9fa; padding: 30px; border-radius: 10px; border-left: 4px solid #059669;">
            <h2 style="color: #333; margin-top: 0;">Username Recovery</h2>
            <p>Hello!</p>
            <p>You requested to recover your username for LifeBud. Here are your account details:</p>
            
            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 0;"><strong>Username:</strong> <span style="color: #059669; font-size: 18px;">${username}</span></p>
            </div>
            
            <p>You can now log in to your LifeBud account using this username.</p>
            <p>If you didn't request this recovery, please ignore this email.</p>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="color: #666; font-size: 14px;">
              This email was sent by LifeBud. If you need help, reply to this email.
            </p>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    console.log(`Username recovery email sent successfully to ${email}`);
    return true;
  } catch (error) {
    console.error('Failed to send forgot username email:', error);
    return false;
  }
}

// Send welcome email to new users
export async function sendWelcomeEmail(email: string, name: string): Promise<boolean> {
  try {
    const mailOptions = {
      from: process.env.GMAIL_EMAIL,
      to: email,
      bcc: process.env.GMAIL_EMAIL, // BCC to lifebud001@gmail.com
      subject: 'Welcome to LifeBud – Let\'s Get Started!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333; background: #ffffff;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #059669; margin: 0; font-size: 32px; font-weight: bold;">LifeBud</h1>
            <p style="color: #666; margin: 5px 0 0 0; font-size: 16px;">Fitness Tracking Made Simple</p>
          </div>
          
          <div style="background: #f8f9fa; padding: 30px; border-radius: 15px; border-left: 5px solid #059669; line-height: 1.6;">
            <h2 style="color: #059669; margin: 0 0 20px 0; font-size: 24px;">Welcome to LifeBud!</h2>
            
            <p style="margin: 0 0 15px 0; font-size: 16px;">We're thrilled to have you join our community. LifeBud is here to help you stay consistent, motivated, and on track with your fitness goals — whether you're just starting out or leveling up your routine.</p>
            
            <p style="margin: 0 0 15px 0; font-size: 16px;">Inside the app, you'll find workout generation tools tailored to you, tools to track your progress, and features designed to make fitness simple and enjoyable.</p>
            
            <p style="margin: 0 0 15px 0; font-size: 16px;">If you have any questions, ideas, or feedback, just hit reply — we'd love to hear from you.</p>
            
            <p style="margin: 0 0 5px 0; font-size: 16px; font-weight: bold; color: #059669;">Here's to your journey toward a stronger, healthier you!</p>
            
            <p style="margin: 20px 0 0 0; font-size: 16px; font-style: italic;">– The LifeBud Team</p>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="color: #666; font-size: 14px; margin: 0;">
              This email was sent by LifeBud. If you need help, reply to this email or contact us at lifebud001@gmail.com
            </p>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    console.log(`Welcome email sent successfully to ${email}`);
    return true;
  } catch (error) {
    console.error('Failed to send welcome email:', error);
    return false;
  }
}

export async function sendAccountDeletionEmail(email: string, username: string): Promise<boolean> {
  try {
    const mailOptions = {
      from: process.env.GMAIL_EMAIL,
      to: email,
      bcc: process.env.GMAIL_EMAIL, // BCC to lifebud001@gmail.com for notification
      subject: 'Your LifeBud Account Has Been Deleted',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333; background: #ffffff;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #059669; margin: 0; font-size: 32px; font-weight: bold;">LifeBud</h1>
            <p style="color: #666; margin: 5px 0 0 0; font-size: 16px;">Fitness Tracking Made Simple</p>
          </div>
          
          <div style="background: #fef2f2; padding: 30px; border-radius: 15px; border-left: 5px solid #dc2626; line-height: 1.6;">
            <h2 style="color: #dc2626; margin: 0 0 20px 0; font-size: 24px;">Account Deletion Confirmation</h2>
            
            <p style="margin: 0 0 15px 0; font-size: 16px;">Hi ${username},</p>
            
            <p style="margin: 0 0 15px 0; font-size: 16px;">We're writing to confirm that your LifeBud account has been permanently deleted as requested.</p>
            
            <p style="margin: 0 0 15px 0; font-size: 16px;">All of your data, including:</p>
            <ul style="margin: 0 0 15px 20px; font-size: 16px;">
              <li>Profile information and account details</li>
              <li>Workout history and session data</li>
              <li>Personal records and achievements</li>
              <li>Social posts and connections</li>
              <li>Custom exercises and workout plans</li>
            </ul>
            
            <p style="margin: 0 0 15px 0; font-size: 16px;">has been permanently removed from our servers.</p>
            
            <p style="margin: 0 0 15px 0; font-size: 16px;">If this deletion was made in error or if you have any questions, please contact us immediately at lifebud001@gmail.com and we'll do our best to assist you.</p>
            
            <p style="margin: 0 0 15px 0; font-size: 16px;">Thank you for being part of the LifeBud community. We wish you all the best in your fitness journey!</p>
            
            <p style="margin: 20px 0 0 0; font-size: 16px; font-style: italic;">– The LifeBud Team</p>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="color: #666; font-size: 14px; margin: 0;">
              This email was sent by LifeBud. If you need help, contact us at lifebud001@gmail.com
            </p>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    console.log(`Account deletion email sent successfully to ${email} for user: ${username}`);
    return true;
  } catch (error) {
    console.error('Failed to send account deletion email:', error);
    return false;
  }
}

// Generic email sending function
export async function sendEmail(options: { to: string; subject: string; html: string }): Promise<boolean> {
  try {
    const mailOptions = {
      from: process.env.GMAIL_EMAIL,
      to: options.to,
      subject: options.subject,
      html: options.html,
    };

    await transporter.sendMail(mailOptions);
    console.log(`Email sent successfully to ${options.to}`);
    return true;
  } catch (error) {
    console.error('Failed to send email:', error);
    return false;
  }
}

// Legacy password reset email (kept for compatibility, but new flow uses recovery ID)
export async function sendPasswordResetEmail(email: string, username: string, resetUrl: string): Promise<boolean> {
  try {
    const mailOptions = {
      from: process.env.GMAIL_EMAIL,
      to: email,
      subject: 'LifeBud - Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #059669; margin: 0;">LifeBud</h1>
            <p style="color: #666; margin: 5px 0;">Fitness Tracking Made Simple</p>
          </div>
          
          <div style="background: #f8f9fa; padding: 30px; border-radius: 10px; border-left: 4px solid #059669;">
            <h2 style="color: #333; margin-top: 0;">Password Reset Request</h2>
            <p>Hello ${username}!</p>
            <p>You requested to reset your password for your LifeBud account.</p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}" 
                 style="background: #059669; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
                Reset Your Password
              </a>
            </div>
            
            <p style="color: #666; font-size: 14px;">
              Or copy and paste this link into your browser:<br>
              <span style="color: #059669; word-break: break-all;">${resetUrl}</span>
            </p>
            
            <p><strong>Important:</strong> This link expires in 1 hour for security reasons.</p>
            <p>If you didn't request this password reset, please ignore this email. Your password will remain unchanged.</p>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="color: #666; font-size: 14px;">
              This email was sent by LifeBud. If you need help, reply to this email.
            </p>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    console.log(`Password reset email sent successfully to ${email}`);
    return true;
  } catch (error) {
    console.error('Failed to send password reset email:', error);
    return false;
  }
}