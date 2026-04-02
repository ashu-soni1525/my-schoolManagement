// parentWelcomeTemplate.js
const parentWelcomeTemplate = (parentName, studentName, schoolName, email, password) => {
  return `
  <div style="font-family: Arial, sans-serif; background:#f4f6f8; padding:40px;">
    <div style="max-width:600px;margin:auto;background:white;border-radius:10px;padding:30px">
      
      <h2 style="color:#2c3e50">Welcome to ${schoolName}</h2>

      <p>Hello <b>${parentName}</b>,</p>

      <p>Your parent account has been created successfully for your child <b>${studentName}</b>.</p>

      <div style="background:#f1f3f5;padding:15px;border-radius:8px;margin:20px 0">
        <p><b>Email:</b> ${email}</p>
        <p><b>Temporary Password:</b> ${password}</p>
      </div>

      <p>Please login and change your password immediately to access your child's academic information, attendance, fees, and more.</p>

      <a 
        href="https://yourdomain.com/login"
        style="display:inline-block;padding:12px 25px;background:#4CAF50;color:white;text-decoration:none;border-radius:5px;margin-top:10px">
        Login Now
      </a>

      <p style="margin-top:30px;font-size:12px;color:#888">
        If you did not request this account, please contact school support.
      </p>
    </div>
  </div>
  `
}

// studentWelcomeTemplate.js
const studentWelcomeTemplate = (studentName, schoolName, email, password) => {
  return `
  <div style="font-family: Arial, sans-serif; background:#f4f6f8; padding:40px;">
    <div style="max-width:600px;margin:auto;background:white;border-radius:10px;padding:30px">
      
      <h2 style="color:#2c3e50">Welcome to ${schoolName}</h2>

      <p>Hello <b>${studentName}</b>,</p>

      <p>Your student account has been created successfully.</p>

      <div style="background:#f1f3f5;padding:15px;border-radius:8px;margin:20px 0">
        <p><b>Email:</b> ${email}</p>
        <p><b>Temporary Password:</b> ${password}</p>
      </div>

      <p>Please login and change your password immediately to access your academic dashboard, assignments, results, and more.</p>

      <a 
        href="https://yourdomain.com/login"
        style="display:inline-block;padding:12px 25px;background:#4CAF50;color:white;text-decoration:none;border-radius:5px;margin-top:10px">
        Login Now
      </a>

      <p style="margin-top:30px;font-size:12px;color:#888">
        If you did not request this account, please contact school support.
      </p>
    </div>
  </div>
  `
}

module.exports = { studentWelcomeTemplate, parentWelcomeTemplate }
