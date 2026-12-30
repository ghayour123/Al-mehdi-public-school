/** Columns available to configurable (PEF-style) student reports. */
export const STUDENT_COLUMNS = {
  admissionNo: "Admission No", name: "Student name", fatherName: "Father's name", gender: "Gender", dob: "Date of birth",
  bForm: "B-Form No", class: "Class", section: "Section", rollNo: "Roll No", admissionDate: "Admission date",
  guardian: "Guardian", guardianCnic: "Guardian CNIC", guardianPhone: "Guardian phone", address: "Address",
  status: "Status", verification: "Verification",
} as const;
