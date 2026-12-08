import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { Role } from '../src/modules/roles/models/role.model.js';
import { Permission } from '../src/modules/permissions/models/permission.model.js';
import { User } from '../src/modules/users/models/user.model.js';

async function seedRealEstateRoles() {
  console.log('Connecting to database...');
  await connectDatabase();
  console.log('Database connected.');

  // 1. Fetch all permissions
  const allPermissions = await Permission.find({}).select('_id code module').lean();
  console.log(`Found ${allPermissions.length} permissions in catalog.`);

  const permIdsByModule = {};
  allPermissions.forEach((p) => {
    if (!permIdsByModule[p.module]) {
      permIdsByModule[p.module] = [];
    }
    permIdsByModule[p.module].push(p._id);
  });

  const getPermsForModules = (...modules) => {
    const ids = [];
    modules.forEach((mod) => {
      if (permIdsByModule[mod]) {
        ids.push(...permIdsByModule[mod]);
      }
    });
    return ids;
  };

  const allPermIds = allPermissions.map((p) => p._id);

  // 2. Define Real Estate PMS Roles according to Client Requirements & BRD
  const roleDefinitions = [
    {
      code: 'SUPER_ADMIN',
      name: 'Super Administrator',
      scope: 'ALL',
      description: 'System-level administrator with full access to the PH-PMS real estate platform.',
      permissions: allPermIds,
    },
    {
      code: 'MD',
      name: 'Managing Director (MD)',
      scope: 'ALL',
      description: 'Executive management, final organizational approvals, full financial and base salary visibility.',
      permissions: allPermIds,
    },
    {
      code: 'CXO',
      name: 'Chief Operating Officer (CxO)',
      scope: 'ORGANIZATION',
      description: 'Operational and executive oversight across real estate projects, BRD & scope signoff.',
      permissions: getPermsForModules(
        'ORG', 'PRJ', 'REQ', 'MLS', 'SPR', 'TSK', 'RES', 'CAP', 'TIME', 'QA', 'DOC', 'CLT', 'RPT', 'NOT', 'DASH', 'AUD'
      ),
    },
    {
      code: 'PM',
      name: 'Real Estate Project Manager (PM)',
      scope: 'PROJECT',
      description: 'Project execution, site progress, schedule, masked hourly cost, timesheet & milestone signoff.',
      permissions: getPermsForModules(
        'PRJ', 'MLS', 'REQ', 'TSK', 'SPR', 'RES', 'CAP', 'TIME', 'QA', 'DOC', 'CLT', 'RPT', 'NOT', 'DASH'
      ),
    },
    {
      code: 'SITE_ENGINEER',
      name: 'Site Engineer / Construction Lead',
      scope: 'PROJECT',
      description: 'On-site construction oversight, daily progress logs, site inspections, and contractor task coordination.',
      permissions: getPermsForModules('PRJ', 'MLS', 'TSK', 'TIME', 'QA', 'DOC', 'NOT', 'DASH'),
    },
    {
      code: 'ARCHITECT',
      name: 'Chief Architect & Design Consultant',
      scope: 'PROJECT',
      description: 'Architectural drawings, structural specifications, design revisions, and BRD scope signoff.',
      permissions: getPermsForModules('PRJ', 'REQ', 'MLS', 'DOC', 'TSK', 'NOT', 'DASH'),
    },
    {
      code: 'QUANTITY_SURVEYOR',
      name: 'Quantity Surveyor & Cost Estimator',
      scope: 'PROJECT',
      description: 'Bill of quantities (BOQ), construction cost estimation, material takeoffs, and contractor valuation.',
      permissions: getPermsForModules('PRJ', 'MLS', 'REQ', 'TIME', 'DOC', 'RPT', 'RES', 'NOT', 'DASH'),
    },
    {
      code: 'FINANCE',
      name: 'Accounts & Commercial Head',
      scope: 'ORGANIZATION',
      description: 'Invoicing, contractor billing, project expenses, contribution margins, and financial approvals.',
      permissions: getPermsForModules('PRJ', 'MLS', 'TIME', 'CLT', 'DOC', 'RPT', 'NOT', 'DASH', 'ORG'),
    },
    {
      code: 'QA',
      name: 'QA & Safety Lead (QA/QC)',
      scope: 'PROJECT',
      description: 'Site quality inspections, safety audits, snag list resolution, and test execution triage.',
      permissions: getPermsForModules('QA', 'TSK', 'PRJ', 'MLS', 'DOC', 'RPT', 'NOT', 'DASH'),
    },
    {
      code: 'CONTRACTOR',
      name: 'General Contractor / Vendor Partner',
      scope: 'PROJECT',
      description: 'Contracted work package execution, milestone delivery claims, and workforce daily logs.',
      permissions: getPermsForModules('TSK', 'MLS', 'TIME', 'DOC', 'NOT', 'DASH'),
    },
    {
      code: 'CLIENT',
      name: 'Client / Property Owner Representative',
      scope: 'CLIENT',
      description: 'Real estate client portal, milestone approvals, change request signoffs, and invoice tracking.',
      permissions: getPermsForModules('PRJ', 'MLS', 'REQ', 'DOC', 'CLT', 'RPT', 'NOT', 'DASH'),
    },
    {
      code: 'HR',
      name: 'HR & Resource Manager',
      scope: 'ORGANIZATION',
      description: 'Workforce staffing, labor allocations, site team deployment, and timesheet administration.',
      permissions: getPermsForModules('EMP', 'HR', 'RES', 'CAP', 'TIME', 'ORG', 'NOT', 'DASH'),
    },
  ];

  for (const def of roleDefinitions) {
    let existing = await Role.findOne({ code: def.code, organizationId: null });
    if (!existing) {
      existing = await Role.create({
        name: def.name,
        code: def.code,
        scope: def.scope,
        description: def.description,
        permissions: def.permissions,
        status: 'ACTIVE',
        organizationId: null,
      });
      console.log(`+ Created role: ${def.name} (${def.code})`);
    } else {
      existing.name = def.name;
      existing.scope = def.scope;
      existing.description = def.description;
      existing.permissions = def.permissions;
      existing.status = 'ACTIVE';
      await existing.save();
      console.log(`= Updated role: ${def.name} (${def.code})`);
    }
  }

  // Ensure admin user has SUPER_ADMIN role
  const superAdminRole = await Role.findOne({ code: 'SUPER_ADMIN', organizationId: null });
  const admin = await User.findOne({ email: 'admin@pehalhealthcare.com' });
  if (admin && superAdminRole) {
    admin.roles = [superAdminRole._id];
    await admin.save({ validateBeforeSave: false });
    console.log(`Assigned SUPER_ADMIN role to ${admin.email}`);
  }

  console.log('Real Estate PMS Roles seeded successfully!');
  process.exit(0);
}

seedRealEstateRoles().catch((err) => {
  console.error('Error seeding roles:', err);
  process.exit(1);
});
