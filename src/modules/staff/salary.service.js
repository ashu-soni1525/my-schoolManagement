const Attendance = require('../attendance/attendance.model')
const Holiday = require('../holidays/holiday.model')
const roleModel = require('../user/role.model')
const { AppError } = require('../../utils/AppError')
const School = require('../super-admin/school.model')
const Salary = require('./salary.model')
const Staff = require('./staff.model')

const MILLISECONDS_IN_A_DAY = 24 * 60 * 60 * 1000

const startOfDay = (value) => {
  const d = new Date(value)
  d.setHours(0, 0, 0, 0)
  return d
}

const endOfDay = (value) => {
  const d = new Date(value)
  d.setHours(23, 59, 59, 999)
  return d
}

const getMonthRange = (month, year) => {
  const monthIndex = Number(month) - 1

  return {
    start: startOfDay(new Date(year, monthIndex, 1)),
    end: endOfDay(new Date(year, monthIndex + 1, 0)),
  }
}

const getDaysInMonth = (month, year) => {
  return new Date(year, month, 0).getDate()
}

const getDateKey = (value) => {
  const d = new Date(value)

  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')

  return `${y}-${m}-${day}`
}

const isSunday = (value) => new Date(value).getDay() === 0

const countSundays = (startDate, endDate) => {
  let count = 0

  const cursor = startOfDay(startDate)
  const last = startOfDay(endDate)

  while (cursor <= last) {
    if (cursor.getDay() === 0) count++

    cursor.setDate(cursor.getDate() + 1)
  }

  return count
}

const getInclusiveDayCount = (start, end) => {
  return Math.floor((startOfDay(end) - startOfDay(start)) / MILLISECONDS_IN_A_DAY) + 1
}

const roundTwo = (v) => Number(v.toFixed(2))

const generateTeacherSalaryService = async ({ schoolId, staffId, month, year, generatedBy }) => {
  const monthNumber = Number(month)
  const yearNumber = Number(year)

  const today = startOfDay(new Date())

  const { start: monthStart, end: monthEnd } = getMonthRange(monthNumber, yearNumber)

  const currentMonthStart = startOfDay(new Date(today.getFullYear(), today.getMonth(), 1))

  if (monthStart > currentMonthStart) {
    throw new AppError(400, 'Salary can only be generated for current or past month')
  }

  const staff = await Staff.findOne({
    _id: staffId,
    school_id: schoolId,
    // roleId: teacherRole._id,
    is_deleted: false,
  })
    .populate('user_id', 'name email')
    .lean()

  if (!staff) {
    throw new AppError(404, 'Teacher not found')
  }

  const baseSalary = Number(staff.salary)

  if (!Number.isFinite(baseSalary) || baseSalary <= 0) {
    throw new AppError(400, 'Invalid salary')
  }

  const joiningDate = startOfDay(staff.date_of_joining)

  const joiningYear = joiningDate.getFullYear()
  const joiningMonth = joiningDate.getMonth() + 1

  /**
   * BLOCK MONTHS BEFORE JOINING
   */
  if (yearNumber < joiningYear || (yearNumber === joiningYear && monthNumber < joiningMonth)) {
    throw new AppError(400, 'Salary cannot be generated before teacher joining month')
  }

  /**
   * PERIOD START
   */
  let periodStart = monthStart

  if (yearNumber === joiningYear && monthNumber === joiningMonth) {
    periodStart = joiningDate
  }

  /**
   * PERIOD END
   */
  const periodEnd =
    monthNumber === today.getMonth() + 1 && yearNumber === today.getFullYear() ? today : monthEnd

  /**
   * TOTAL DAYS IN PERIOD
   */
  const totalDaysInPeriod = getInclusiveDayCount(periodStart, periodEnd)

  /**
   * HOLIDAYS
   */
  //console.log(schoolId, periodStart, periodEnd,endOfDay(periodEnd), 'fetching holidays with these params---')
  const holidayDocs = await Holiday.find({
    schoolId,
    date: {
      $gte: periodStart,
      $lte: endOfDay(periodEnd),
    },
  }).lean()
  //console.log(holidayDocs, 'holidays---')
  const paidHolidayKeys = new Set()

  for (const h of holidayDocs) {
    if (!isSunday(h.date)) {
      paidHolidayKeys.add(getDateKey(h.date))
    }
  }
  //console.log(paidHolidayKeys, 'paid holiday keys---')
  /**
   * SUNDAYS
   */
  //console.log(periodStart, periodEnd, 'period start and end---')
  const sundayCount = countSundays(periodStart, periodEnd)

  /**
   * ATTENDANCE
   */
  const attendanceRecords = await Attendance.find({
    schoolId,
    teacherId: staff.user_id._id,
    type: 'teacher',
    date: {
      $gte: periodStart,
      $lte: endOfDay(periodEnd),
    },
  })
    .select('date checkInTime')
    .lean()

  const presentKeys = new Set()

  for (const a of attendanceRecords) {
    if (!a.checkInTime) continue

    const key = getDateKey(a.date)

    if (isSunday(a.date)) continue
    if (paidHolidayKeys.has(key)) continue

    presentKeys.add(key)
  }

  const presentDays = presentKeys.size

  /**
   * ABSENTS
   */
  let absentDays = 0

  const cursor = startOfDay(periodStart)
  const last = startOfDay(periodEnd)

  while (cursor <= last) {
    const key = getDateKey(cursor)

    if (cursor.getDay() !== 0 && !paidHolidayKeys.has(key) && !presentKeys.has(key)) {
      absentDays++
    }

    cursor.setDate(cursor.getDate() + 1)
  }

  /**
   * SALARY
   */
  const totalDaysInMonth = getDaysInMonth(monthNumber, yearNumber)

  let payableDays = presentDays + sundayCount + paidHolidayKeys.size
  //console.log(sundayCount,paidHolidayKeys.size, 'sundays and paid holidays---')
  if (payableDays > totalDaysInMonth) {
    payableDays = totalDaysInMonth
  }

  const perDaySalary = roundTwo(baseSalary / totalDaysInMonth)

  const generatedSalary = roundTwo(perDaySalary * payableDays)

  const payload = {
    schoolId,
    staffId: staff._id,
    teacherUserId: staff.user_id._id,
    month: monthNumber,
    year: yearNumber,
    baseSalary,
    sundayCount,
    paidHolidayCount: paidHolidayKeys.size,
    perDaySalary,
    presentDays,
    absentDays,
    payableDays,
    generatedSalary,
    generatedBy,
    generatedAt: new Date(),
  }

  const existing = await Salary.findOne({
    schoolId,
    staffId: staff._id,
    month: monthNumber,
    year: yearNumber,
  })

  const salary = await Salary.findOneAndUpdate(
    {
      schoolId,
      staffId: staff._id,
      month: monthNumber,
      year: yearNumber,
    },
    payload,
    {
      new: true,
      upsert: true,
    }
  )

  return {
    salary,
    regenerated: !!existing,
  }
}

const getStaffSalaryHistoryService = async ({ schoolId, staffId }) => {
  const staff = await Staff.findOne({
    _id: staffId,
    school_id: schoolId,
    is_deleted: false,
  })
    .populate('user_id', 'name email phone')
    .populate('roleId', 'name')
    .lean()

  if (!staff) {
    throw new AppError(404, 'Staff not found')
  }

  const salaries = await Salary.find({
    schoolId,
    staffId,
  })
    .populate('generatedBy', 'name email')
    .sort({ year: -1, month: -1, createdAt: -1 })
    .lean()

  return {
    staff: {
      _id: staff._id,
      employee_id: staff.employee_id,
      designation: staff.designation,
      department: staff.department,
      salary: staff.salary,
      role: staff.roleId,
      user: staff.user_id,
    },
    totalSalaries: salaries.length,
    salaries,
  }
}

const getStaffSalaryInvoiceDataService = async ({ schoolId, staffId, salaryId }) => {
  const [staff, salary, school] = await Promise.all([
    Staff.findOne({
      _id: staffId,
      school_id: schoolId,
      is_deleted: false,
    })
      .populate('user_id', 'name email phone')
      .populate('roleId', 'name')
      .lean(),
    Salary.findOne({
      _id: salaryId,
      schoolId,
      staffId,
    })
      .populate('generatedBy', 'name email')
      .lean(),
    School.findById(schoolId).select('name email phone address').lean(),
  ])

  if (!staff) {
    throw new AppError(404, 'Staff not found')
  }

  if (!salary) {
    throw new AppError(404, 'Salary record not found')
  }

  return {
    school: school || null,
    staff: {
      _id: staff._id,
      employee_id: staff.employee_id,
      designation: staff.designation,
      department: staff.department,
      salary: staff.salary,
      role: staff.roleId,
      user: staff.user_id,
    },
    salary,
  }
}

const saveStaffSalaryInvoiceService = async ({ schoolId, staffId, salaryId, invoice }) => {
  const salary = await Salary.findOneAndUpdate(
    {
      _id: salaryId,
      schoolId,
      staffId,
    },
    {
      $set: {
        invoice,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  )
    .populate('generatedBy', 'name email')
    .lean()

  if (!salary) {
    throw new AppError(404, 'Salary record not found')
  }

  return salary
}

module.exports = {
  generateTeacherSalaryService,
  getStaffSalaryHistoryService,
  getStaffSalaryInvoiceDataService,
  saveStaffSalaryInvoiceService,
}
