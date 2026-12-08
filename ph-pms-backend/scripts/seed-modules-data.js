import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { Organization } from '../src/modules/organizations/models/organization.model.js';
import { User } from '../src/modules/users/models/user.model.js';
import { Role } from '../src/modules/roles/models/role.model.js';
import { Client } from '../src/modules/clients/models/client.model.js';
import { Department } from '../src/modules/departments/models/department.model.js';
import { Designation } from '../src/modules/designations/models/designation.model.js';
import { Employee } from '../src/modules/employees/models/employee.model.js';
import { Resource } from '../src/modules/resources/models/resource.model.js';
import { Project } from '../src/modules/projects/models/project.model.js';
import { Approval } from '../src/modules/approvals/models/approval.model.js';
import { Bug } from '../src/modules/bugs/models/bug.model.js';
import { Timesheet } from '../src/modules/timesheets/models/timesheet.model.js';
import { hashPassword } from '../src/utils/password.js';

async function seed() {
  console.log('Connecting to database...');
  await connectDatabase();
  console.log('Database connected.');

  // 1. Get or create Admin user first
  let admin = await User.findOne({ email: 'admin@pehalhealthcare.com' });
  if (!admin) {
    const pwHash = await hashPassword('ChangeMe@12345');
    admin = await User.create({
      name: 'PH PMS Admin',
      email: 'admin@pehalhealthcare.com',
      passwordHash: pwHash,
      status: 'ACTIVE',
      accountType: 'SYSTEM',
    });
  }

  // Drop stale slug_1 index if exists
  try {
    await Organization.collection.dropIndex('slug_1');
  } catch {}
  try {
    await Employee.collection.dropIndex('organizationId_1_email_1');
  } catch {}

  // 2. Organization
  let org = await Organization.findOne();
  if (!org) {
    org = await Organization.create({
      name: 'Pehal Healthcare Technologies Pvt. Ltd.',
      legalName: 'Pehal Healthcare Technologies Private Limited',
      code: 'PEHAL',
      status: 'ACTIVE',
      createdBy: admin._id,
      updatedBy: admin._id,
    });
    console.log('Created Organization:', org.name);
  } else {
    console.log('Using existing Organization:', org.name, org._id);
  }

  // Bind admin to organization
  admin.organizationId = org._id;
  await admin.save();
  console.log('Bound admin to Organization:', org._id);

  // 3. Clients
  let apollo = await Client.findOne({ organizationId: org._id, clientCode: 'APOLLO' });
  if (!apollo) {
    apollo = await Client.create({
      organizationId: org._id,
      clientCode: 'APOLLO',
      legalName: 'Apollo Hospitals Enterprise Ltd.',
      displayName: 'Apollo Hospitals',
      industry: 'Healthcare & Hospitals',
      status: 'ACTIVE',
    });
    console.log('Created Client: Apollo Hospitals');
  }

  let hcg = await Client.findOne({ organizationId: org._id, clientCode: 'HCG' });
  if (!hcg) {
    hcg = await Client.create({
      organizationId: org._id,
      clientCode: 'HCG',
      legalName: 'Healthcare Global Enterprises Ltd.',
      displayName: 'Healthcare Global Network',
      industry: 'Oncology & Multi-specialty Healthcare',
      status: 'ACTIVE',
    });
    console.log('Created Client: HCG');
  }

  // 4. Departments
  let appDevDept = await Department.findOne({ organizationId: org._id, name: 'Application Development' });
  if (!appDevDept) {
    appDevDept = await Department.create({
      organizationId: org._id,
      name: 'Application Development',
      code: 'APP-DEV',
      status: 'ACTIVE',
    });
  }

  let prodDept = await Department.findOne({ organizationId: org._id, name: 'Product Engineering' });
  if (!prodDept) {
    prodDept = await Department.create({
      organizationId: org._id,
      name: 'Product Engineering',
      code: 'PROD-ENG',
      status: 'ACTIVE',
    });
  }

  let qaDept = await Department.findOne({ organizationId: org._id, name: 'Quality Assurance' });
  if (!qaDept) {
    qaDept = await Department.create({
      organizationId: org._id,
      name: 'Quality Assurance',
      code: 'QA-SERVICES',
      status: 'ACTIVE',
    });
  }

  // 5. Designations
  let pmDesig = await Designation.findOne({ organizationId: org._id, name: 'Project Manager' });
  if (!pmDesig) {
    pmDesig = await Designation.create({
      organizationId: org._id,
      name: 'Project Manager',
      code: 'PM',
      departmentId: appDevDept._id,
      status: 'ACTIVE',
    });
  }

  let tlDesig = await Designation.findOne({ organizationId: org._id, name: 'Technical Lead' });
  if (!tlDesig) {
    tlDesig = await Designation.create({
      organizationId: org._id,
      name: 'Technical Lead',
      code: 'TECH-LEAD',
      departmentId: appDevDept._id,
      status: 'ACTIVE',
    });
  }

  let qaDesig = await Designation.findOne({ organizationId: org._id, name: 'Senior QA Engineer' });
  if (!qaDesig) {
    qaDesig = await Designation.create({
      organizationId: org._id,
      name: 'Senior QA Engineer',
      code: 'SR-QA',
      departmentId: qaDept._id,
      status: 'ACTIVE',
    });
  }

  // 6. Users & Employees & Resources
  const teamMembers = [
    {
      name: 'Rahul Verma',
      email: 'rahul.verma@pehalhealthcare.com',
      code: 'PHT-EMP-0101',
      dept: appDevDept._id,
      desig: pmDesig._id,
      skill: 'Agile Project Delivery',
      secondarySkills: ['Healthcare IT', 'Jira', 'Risk Management'],
      alloc: 85,
    },
    {
      name: 'Amit Kumar',
      email: 'amit.kumar@pehalhealthcare.com',
      code: 'PHT-EMP-0102',
      dept: appDevDept._id,
      desig: tlDesig._id,
      skill: 'Node.js & Microservices',
      secondarySkills: ['PostgreSQL', 'Redis', 'AWS Lambda'],
      alloc: 120, // overallocated
    },
    {
      name: 'Neha Patel',
      email: 'neha.patel@pehalhealthcare.com',
      code: 'PHT-EMP-0103',
      dept: prodDept._id,
      desig: tlDesig._id,
      skill: 'React & Next.js',
      secondarySkills: ['TypeScript', 'TailwindCSS', 'State Management'],
      alloc: 75,
    },
    {
      name: 'Vikram Singh',
      email: 'vikram.singh@pehalhealthcare.com',
      code: 'PHT-EMP-0104',
      dept: qaDept._id,
      desig: qaDesig._id,
      skill: 'QA Automation',
      secondarySkills: ['Selenium', 'Playwright', 'Cypress', 'API Testing'],
      alloc: 80,
    },
    {
      name: 'Pooja Singh',
      email: 'pooja.singh@pehalhealthcare.com',
      code: 'PHT-EMP-0105',
      dept: prodDept._id,
      desig: tlDesig._id,
      skill: 'AI & Machine Learning',
      secondarySkills: ['Python', 'TensorFlow', 'NLP Clinical Models'],
      alloc: 50,
    },
    {
      name: 'Karthik Reddy',
      email: 'karthik.reddy@pehalhealthcare.com',
      code: 'PHT-EMP-0106',
      dept: appDevDept._id,
      desig: tlDesig._id,
      skill: 'Java / Spring Boot',
      secondarySkills: ['J2EE', 'Hibernate', 'REST APIs'],
      alloc: 0, // bench
    },
  ];

  const pwHash = await hashPassword('Pehal@2026!');
  const employeesMap = [];

  for (const tm of teamMembers) {
    let u = await User.findOne({ email: tm.email });
    if (!u) {
      u = await User.create({
        name: tm.name,
        email: tm.email,
        passwordHash: pwHash,
        status: 'ACTIVE',
        organizationId: org._id,
      });
    }

    let emp = await Employee.findOne({ organizationId: org._id, employeeCode: tm.code });
    if (!emp) {
      emp = await Employee.create({
        organizationId: org._id,
        userId: u._id,
        employeeCode: tm.code,
        departmentId: tm.dept,
        designationId: tm.desig,
        joiningDate: new Date('2024-01-15'),
        employmentType: 'FULL_TIME',
        status: 'ACTIVE',
      });
    }

    u.employeeId = emp._id;
    await u.save();

    let res = await Resource.findOne({ organizationId: org._id, employeeId: emp._id });
    if (!res) {
      res = await Resource.create({
        organizationId: org._id,
        employeeId: emp._id,
        departmentId: tm.dept,
        designationId: tm.desig,
        primarySkill: tm.skill,
        secondarySkills: tm.secondarySkills,
        currentAllocationPercent: tm.alloc,
        availabilityPercent: Math.max(0, 100 - tm.alloc),
        effectiveCapacityHours: 7.2,
        employmentType: 'FULL_TIME',
      });
    } else {
      res.primarySkill = tm.skill;
      res.secondarySkills = tm.secondarySkills;
      res.currentAllocationPercent = tm.alloc;
      await res.save();
    }

    employeesMap.push({ user: u, employee: emp, resource: res, ...tm });
  }
  console.log(`Configured ${employeesMap.length} team members and resources.`);

  // 7. Projects
  let p1 = await Project.findOne({ organizationId: org._id, projectCode: 'PHT-2026-AICMS-001' });
  if (!p1) {
    p1 = await Project.create({
      organizationId: org._id,
      projectCode: 'PHT-2026-AICMS-001',
      projectName: 'AI-CMS Implementation - Apollo Hospitals',
      clientId: apollo._id,
      projectCategory: 'ENTERPRISE_CORE',
      contractType: 'FIXED_PRICE',
      contractValue: 4800000,
      crValue: 450000,
      budget: 5250000,
      currency: 'INR',
      projectHealth: 'GREEN',
      status: 'ACTIVE',
      progress: 68,
      startDate: new Date('2026-01-01'),
      targetEndDate: new Date('2026-06-30'),
      businessUnit: 'Healthcare Systems',
    });
    console.log('Created Project: PHT-2026-AICMS-001');
  }

  let p2 = await Project.findOne({ organizationId: org._id, projectCode: 'PHT-2026-WEB-002' });
  if (!p2) {
    p2 = await Project.create({
      organizationId: org._id,
      projectCode: 'PHT-2026-WEB-002',
      projectName: 'Pehal Patient Telehealth Portal',
      clientId: hcg._id,
      projectCategory: 'WEB_PORTAL',
      contractType: 'FIXED_PRICE',
      contractValue: 2400000,
      crValue: 0,
      budget: 2400000,
      currency: 'INR',
      projectHealth: 'AMBER',
      status: 'ACTIVE',
      progress: 85,
      startDate: new Date('2026-02-01'),
      targetEndDate: new Date('2026-05-31'),
      businessUnit: 'Digital Health',
    });
    console.log('Created Project: PHT-2026-WEB-002');
  }

  let p3 = await Project.findOne({ organizationId: org._id, projectCode: 'PHT-2026-RND-004' });
  if (!p3) {
    p3 = await Project.create({
      organizationId: org._id,
      projectCode: 'PHT-2026-RND-004',
      projectName: 'Internal AI Diagnostics POC',
      clientId: apollo._id,
      projectCategory: 'R_AND_D',
      contractType: 'INTERNAL',
      contractValue: 0,
      crValue: 0,
      budget: 850000,
      currency: 'INR',
      billingType: 'INTERNAL',
      projectHealth: 'GREEN',
      status: 'ACTIVE',
      progress: 40,
      startDate: new Date('2026-03-01'),
      targetEndDate: new Date('2026-08-31'),
      businessUnit: 'R&D Lab',
    });
    console.log('Created Project: PHT-2026-RND-004');
  }

  // 8. Approvals
  const approvalsSeed = [
    {
      code: 'PHT-2026-AICMS-001-CR-003',
      entityType: 'CHANGE_REQUEST',
      title: 'Integration of Third-Party Laboratory Information System (LIS) API',
      description: 'Client requested bidirectional sync with laboratory analyzer hardware not included in Baseline V1.',
      projectId: p1._id,
      requiredRole: 'CXO',
      commercialImpact: 450000,
      scheduleImpactDays: 12,
      status: 'PENDING',
    },
    {
      code: 'PHT-2026-WEB-002-DEP-1.3',
      entityType: 'DEPLOYMENT',
      title: 'Patient Teleconsultation Portal v1.3.0 Go-Live',
      description: 'QA Sign-off achieved with 0 critical/high bugs. Rollback scripts and DB backups verified.',
      projectId: p2._id,
      requiredRole: 'PROJECT_MANAGER',
      commercialImpact: 0,
      scheduleImpactDays: 0,
      status: 'PENDING',
    },
    {
      code: 'PHT-2026-AICMS-001-RES-009',
      entityType: 'RESOURCE',
      title: 'MERN Developer Allocation Increase to 125%',
      description: 'Temporary 2-week allocation surge for senior backend developer to complete HL7 FHIR integration.',
      projectId: p1._id,
      requiredRole: 'VP',
      commercialImpact: 0,
      scheduleImpactDays: 6,
      status: 'PENDING',
    },
    {
      code: 'PHT-2026-RND-004-BRD-1.0',
      entityType: 'BRD',
      title: 'AI Symptom Triage Engine Functional Specification Baseline V1',
      description: 'Complete requirement decomposition into 24 features and 68 user stories ready for Sprint 1.',
      projectId: p3._id,
      requiredRole: 'CXO',
      commercialImpact: 0,
      scheduleImpactDays: 0,
      status: 'PENDING',
    },
  ];

  for (const ap of approvalsSeed) {
    let existing = await Approval.findOne({ organizationId: org._id, entityCode: ap.code });
    if (!existing) {
      await Approval.create({
        organizationId: org._id,
        entityType: ap.entityType,
        entityId: ap.projectId,
        entityCode: ap.code,
        title: ap.title,
        description: ap.description,
        projectId: ap.projectId,
        requestedBy: admin._id,
        requiredRole: ap.requiredRole,
        commercialImpact: ap.commercialImpact,
        scheduleImpactDays: ap.scheduleImpactDays,
        status: ap.status,
      });
      console.log('Created Approval Gate:', ap.code);
    }
  }

  // 9. Bugs
  const bugsSeed = [
    {
      bugId: 'PHT-2026-AICMS-001-BUG-0014',
      title: 'HL7 Message ingestion buffer overflow on concurrent patient feeds',
      description: 'Buffer overflow detected when processing >1000 HL7 messages simultaneously in hospital staging lab.',
      projectId: p1._id,
      severity: 'CRITICAL',
      status: 'FIX_IN_PROGRESS',
      environment: 'STAGING',
      reopenCount: 1,
    },
    {
      bugId: 'PHT-2026-AICMS-001-BUG-0015',
      title: 'Session token expiry not redirecting cleanly to MFA challenge',
      description: 'Token refresh expiration silently aborts without displaying user session prompt.',
      projectId: p1._id,
      severity: 'HIGH',
      status: 'READY_FOR_RETEST',
      environment: 'QA',
      reopenCount: 0,
    },
    {
      bugId: 'PHT-2026-WEB-002-BUG-0008',
      title: 'Patient video call preview shows black screen in Safari iOS 18',
      description: 'WebRTC video track negotiation fails on mobile Safari 18 due to autoplay restrictions.',
      projectId: p2._id,
      severity: 'MEDIUM',
      status: 'ASSIGNED',
      environment: 'UAT',
      reopenCount: 0,
    },
    {
      bugId: 'PHT-2026-WEB-002-BUG-0009',
      title: 'Prescription PDF download fails when doctor notes contain special characters',
      description: 'PDF generation microservice fails with encoding exception on special Unicode characters.',
      projectId: p2._id,
      severity: 'LOW',
      status: 'CLOSED',
      environment: 'PRODUCTION',
      reopenCount: 0,
    },
  ];

  for (const bg of bugsSeed) {
    let existing = await Bug.findOne({ organizationId: org._id, bugId: bg.bugId });
    if (!existing) {
      await Bug.create({
        organizationId: org._id,
        projectId: bg.projectId,
        bugId: bg.bugId,
        title: bg.title,
        description: bg.description,
        severity: bg.severity,
        status: bg.status,
        environment: bg.environment,
        reopenCount: bg.reopenCount,
      });
      console.log('Created Bug:', bg.bugId);
    }
  }

  // 10. Timesheets
  const empVerma = employeesMap[0]?.employee;
  if (empVerma) {
    let existingTs = await Timesheet.findOne({ employeeId: empVerma._id });
    if (!existingTs) {
      await Timesheet.create({
        employeeId: empVerma._id,
        weekStart: new Date('2026-11-09'),
        weekEnd: new Date('2026-11-14'),
        status: 'SUBMITTED',
        totalHours: 43.5,
        billableHours: 37.5,
        submittedAt: new Date(),
        createdBy: admin._id,
      });
      console.log('Created Timesheet for Employee:', empVerma.employeeCode);
    }
  }

  console.log('\n========================================');
  console.log('ALL MODULES REAL DATA SEEDING COMPLETE!');
  console.log('========================================');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed Error:', err);
  process.exit(1);
});
