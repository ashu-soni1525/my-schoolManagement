# Staff Module - CRUD Operations Documentation

## Overview

Complete Staff management system with salary management, designation, documents (Aadhar, PAN, Certificates), credentials, and role-based access control.

## Features

- ✅ Create staff with auto-generated password and employee ID
- ✅ Full CRUD operations (Create, Read, Update, Delete)
- ✅ Salary management with allowances and deductions
- ✅ Document management (Aadhar, PAN, Certificates)
- ✅ Credentials stored in User model
- ✅ Role-based assignments from Role model
- ✅ Password management and change functionality
- ✅ Soft delete support
- ✅ Filter by status, designation, and role

---

## API Endpoints

### 1. Create Staff

**POST** `/api/staff/create`

Creates a new staff member with auto-generated password and credentials.

**Request Body:**

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": 9876543210,
  "designation": "Teacher",
  "date_of_joining": "2024-01-15",
  "department": "Mathematics",
  "qualification": "B.Ed, M.Sc",
  "experience": 5,
  "role": "607f1f77bcf86cd799439011",
  "salary": {
    "base_salary": 50000,
    "currency": "INR",
    "effective_from": "2024-01-15",
    "allowances": {
      "dearness_allowance": 5000,
      "house_rent_allowance": 10000,
      "medical_allowance": 2000
    },
    "deductions": {
      "provident_fund": 3000,
      "income_tax": 5000
    }
  },
  "contact": {
    "personal_email": "john.personal@example.com",
    "phone": "9876543210",
    "address": "123 Main Street",
    "city": "New York",
    "state": "NY",
    "postal_code": "10001",
    "country": "USA"
  },
  "bank_details": {
    "account_holder_name": "John Doe",
    "account_number": "1234567890",
    "bank_name": "State Bank",
    "branch_name": "Main Branch",
    "ifsc_code": "SBIN0001234"
  },
  "emergency_contact": {
    "name": "Jane Doe",
    "relation": "Spouse",
    "phone": "9876543211",
    "address": "123 Main Street"
  }
}
```

**Response:**

```json
{
  "success": true,
  "message": "Staff created successfully",
  "data": {
    "staff": {
      "_id": "607f1f77bcf86cd799439012",
      "employee_id": "EMP-123456-789",
      "name": "John Doe",
      "designation": "Teacher",
      "salary": { ... },
      "documents": { ... },
      "role": { "_id": "...", "name": "Staff" }
    },
    "credentials": {
      "email": "john@example.com",
      "password": "xYz#9K$mL2@vQ8r",
      "note": "Please change password on first login"
    }
  }
}
```

---

### 2. Get All Staff

**GET** `/api/staff`

Retrieve all staff members with optional filters.

**Query Parameters:**

- `status` (optional): `active`, `inactive`, `on_leave`, `terminated`
- `designation` (optional): Staff designation
- `role` (optional): Role ID

**Example:** `GET /api/staff?status=active&designation=Teacher`

**Response:**

```json
{
  "success": true,
  "message": "Staff fetched successfully",
  "count": 15,
  "data": [
    {
      "_id": "607f1f77bcf86cd799439012",
      "employee_id": "EMP-123456-789",
      "name": "John Doe",
      "designation": "Teacher",
      "status": "active",
      "salary": { ... },
      "documents": { ... }
    }
  ]
}
```

---

### 3. Get Staff by ID

**GET** `/api/staff/:staffId`

Retrieve specific staff details by staff ID.

**Response:**

```json
{
  "success": true,
  "message": "Staff fetched successfully",
  "data": {
    "_id": "607f1f77bcf86cd799439012",
    "employee_id": "EMP-123456-789",
    "name": "John Doe",
    "designation": "Teacher",
    "salary": { ... },
    "documents": { ... },
    "role": { ... }
  }
}
```

---

### 4. Get Staff by Employee ID

**GET** `/api/staff/employee/:employeeId`

Retrieve staff by employee ID.

**Example:** `GET /api/staff/employee/EMP-123456-789`

---

### 5. Update Staff

**PUT** `/api/staff/:staffId`

Update staff information.

**Request Body (partial update):**

```json
{
  "designation": "Vice Principal",
  "department": "Administration",
  "status": "active",
  "contact": {
    "phone": "9876543210"
  }
}
```

**Response:**

```json
{
  "success": true,
  "message": "Staff updated successfully",
  "data": { ... }
}
```

---

### 6. Delete Staff (Soft Delete)

**DELETE** `/api/staff/:staffId`

Soft delete a staff member (marks as deleted, doesn't remove data).

**Response:**

```json
{
  "success": true,
  "message": "Staff deleted successfully"
}
```

---

### 7. Update Salary

**PUT** `/api/staff/:staffId/salary`

Update salary and compensation details.

**Request Body:**

```json
{
  "base_salary": 55000,
  "effective_from": "2024-06-01",
  "allowances": {
    "dearness_allowance": 5500,
    "house_rent_allowance": 11000,
    "medical_allowance": 2000
  },
  "deductions": {
    "provident_fund": 3300,
    "income_tax": 5500
  }
}
```

**Response:**

```json
{
  "success": true,
  "message": "Salary updated successfully",
  "data": { ... }
}
```

---

### 8. Upload Documents

**POST** `/api/staff/:staffId/documents`

Upload staff documents (Aadhar, PAN, Certificates).

**Request Body (Aadhar Card):**

```json
{
  "type": "aadhar_card",
  "document": {
    "number": "1234567890123456",
    "verified": false,
    "file_url": "https://storage.example.com/aadhar.pdf"
  }
}
```

**Request Body (PAN Card):**

```json
{
  "type": "pan_card",
  "document": {
    "number": "AAAAA1234A",
    "verified": false,
    "file_url": "https://storage.example.com/pan.pdf"
  }
}
```

**Request Body (Certificate):**

```json
{
  "type": "certificate",
  "certificate": {
    "certificate_type": "B.Ed",
    "issued_by": "University of Delhi",
    "issue_date": "2018-06-15",
    "file_url": "https://storage.example.com/certificate.pdf"
  }
}
```

**Request Body (Other Documents):**

```json
{
  "type": "other",
  "document": {
    "document_name": "Experience Letter",
    "file_url": "https://storage.example.com/experience.pdf"
  }
}
```

**Response:**

```json
{
  "success": true,
  "message": "Document uploaded successfully",
  "data": { ... }
}
```

---

### 9. Change Password

**POST** `/api/staff/:staffId/change-password`

Change staff password.

**Request Body:**

```json
{
  "newPassword": "NewSecureP@ss123"
}
```

**Password Requirements:**

- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character (@$!%\*?&)

**Response:**

```json
{
  "success": true,
  "message": "Password changed successfully"
}
```

---

## Database Models

### Staff Model

```javascript
{
  school_id: ObjectId (ref: School),
  user_id: ObjectId (ref: User) - Unique,
  employee_id: String - Unique,
  designation: String,
  date_of_joining: Date,
  department: String,
  qualification: String,
  experience: Number,

  // Salary Management
  salary: {
    base_salary: Number,
    currency: String,
    effective_from: Date,
    allowances: {
      dearness_allowance: Number,
      house_rent_allowance: Number,
      medical_allowance: Number,
      other_allowances: Array
    },
    deductions: {
      provident_fund: Number,
      income_tax: Number,
      insurance: Number,
      other_deductions: Array
    }
  },

  // Documents
  documents: {
    aadhar_card: { number, verified, file_url },
    pan_card: { number, verified, file_url },
    certificates: Array,
    other_documents: Array
  },

  // Role
  role: ObjectId (ref: Role),

  // Bank Details
  bank_details: { ... },

  // Contact Information
  contact: { ... },

  // Emergency Contact
  emergency_contact: { ... },

  status: Enum['active', 'inactive', 'on_leave', 'terminated'],
  is_deleted: Boolean
}
```

### User Model (Enhanced)

```javascript
{
  school_id: ObjectId,
  name: String,
  email: String,
  phone: Number,
  password: String (hashed),
  status: Enum['active', 'inactive', 'blocked'],
  accessToken: String,
  refreshToken: String,
  createdAt: Date,
  updatedAt: Date
}
```

### Role Model

```javascript
{
  school_id: ObjectId,
  name: String (Staff, Teacher, Admin, etc.),
  description: String,
  permissions: Array[ObjectId],
  status: Enum['active', 'inactive'],
  createdAt: Date,
  updatedAt: Date
}
```

---

## Validation Rules

### Create Staff

- **name**: Required, string, trimmed
- **email**: Required, valid email, unique, lowercase
- **phone**: Required, number, unique
- **designation**: Required, enum (Principal, Vice Principal, Teacher, etc.)
- **date_of_joining**: Required, date
- **role**: Required, valid role ID
- **salary**: Required object with base_salary

### Update Staff

- All fields optional
- At least one field must be provided
- Email and phone must be unique if updated

### Update Salary

- **base_salary**: Required, number >= 0
- **effective_from**: Optional, date

---

## Features & Notes

1. **Auto-Generated Password**: Creates secure 12-character password with uppercase, lowercase, numbers, and special characters
2. **Auto-Generated Employee ID**: Format: `EMP-XXXXXX-XXX` (timestamp + random)
3. **Soft Delete**: Staff records are marked as deleted, not permanently removed
4. **Role Management**: Automatically links staff to Role model for permission control
5. **Salary Tracking**: Maintains salary history with effective dates
6. **Document Verification**: Track document verification status
7. **Comprehensive Filters**: Filter by status, designation, and role

---

## Error Handling

All endpoints return consistent error responses:

```json
{
  "success": false,
  "message": "Error description"
}
```

Common HTTP Status Codes:

- `201`: Created successfully
- `200`: Success
- `400`: Bad request / Validation error
- `404`: Not found
- `500`: Server error

---

## Integration Notes

- Ensure `school_id` is passed from middleware (tenant context)
- Implement file upload service integration for document URLs
- Add authentication middleware to protect routes
- Add authorization middleware to check staff creation permissions
- Implement email service to send credentials to staff email
- Add audit logging for staff changes
