import mongoose from 'mongoose';
import './client-contact.model.js';

const { Schema } = mongoose;

const addressSchema = new Schema(
  {
    line1: {
      type: String,
      trim: true,
      maxlength: 250,
      default: null,
    },

    line2: {
      type: String,
      trim: true,
      maxlength: 250,
      default: null,
    },

    city: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    state: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    country: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'India',
    },

    postalCode: {
      type: String,
      trim: true,
      maxlength: 20,
      default: null,
    },
  },
  {
    _id: false,
  }
);

const clientSchema = new Schema(
  {
    /**
     * Organization
     */
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },

    /**
     * Client ID
     *
     * Human-readable business identifier.
     */
    clientCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 30,
    },

    /**
     * Legal Name
     */
    legalName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 250,
    },

    /**
     * Display Name
     */
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 200,
    },

    /**
     * Industry
     *
     * BRD requires Industry but does not
     * prescribe a fixed industry enum.
     */
    industry: {
      type: String,
      trim: true,
      maxlength: 150,
      default: null,
      index: true,
    },

    /**
     * Website
     */
    website: {
      type: String,
      trim: true,
      maxlength: 255,
      default: null,
    },

    /**
     * GSTIN
     */
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 20,
      default: null,
    },

    /**
     * PAN
     */
    pan: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 20,
      default: null,
    },

    /**
     * Billing Address
     */
    billingAddress: {
      type: addressSchema,
      default: null,
    },

    /**
     * Communication Address
     */
    communicationAddress: {
      type: addressSchema,
      default: null,
    },

    /**
     * Primary Contact
     *
     * References client_contacts.
     */
    primaryContactId: {
      type: Schema.Types.ObjectId,
      ref: 'ClientContact',
      default: null,
      index: true,
    },

    /**
     * Email
     */
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 150,
      default: null,
    },

    /**
     * Phone
     */
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: null,
    },

    /**
     * WhatsApp
     */
    whatsapp: {
      type: String,
      trim: true,
      maxlength: 30,
      default: null,
    },

    /**
     * Logo (Base64 data URI or image URL)
     */
    logo: {
      type: String,
      default: null,
    },

    /**
     * Account Manager
     *
     * Employee responsible for the client account.
     */
    accountManagerId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
      index: true,
    },

    /**
     * Contract Start
     */
    contractStart: {
      type: Date,
      default: null,
      index: true,
    },

    /**
     * Contract End
     */
    contractEnd: {
      type: Date,
      default: null,
      index: true,
    },

    /**
     * SLA
     *
     * BRD specifies SLA but does not define
     * a detailed internal SLA structure.
     *
     * Therefore it is intentionally kept
     * configurable.
     */
    sla: {
      type: Schema.Types.Mixed,
      default: null,
    },

    /**
     * Billing Model
     */
    billingModel: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
      index: true,
    },

    /**
     * Status
     */
    status: {
      type: String,
      enum: [
        'ACTIVE',
        'INACTIVE',
        'ARCHIVED',
      ],
      default: 'ACTIVE',
      index: true,
    },

    /**
     * Notes
     */
    notes: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: null,
    },

    /**
     * Audit
     */
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },

    deletedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

/**
 * Client ID unique within organization
 */
clientSchema.index(
  {
    organizationId: 1,
    clientCode: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
    },
  }
);

/**
 * Client display/search
 */
clientSchema.index({
  organizationId: 1,
  displayName: 1,
  status: 1,
  deletedAt: 1,
});

/**
 * Industry / billing model filtering
 */
clientSchema.index({
  organizationId: 1,
  industry: 1,
  billingModel: 1,
  status: 1,
});

/**
 * Account manager lookup
 */
clientSchema.index({
  organizationId: 1,
  accountManagerId: 1,
  status: 1,
});

/**
 * Contract period
 */
clientSchema.index({
  organizationId: 1,
  contractStart: 1,
  contractEnd: 1,
});

/**
 * Status + soft delete
 */
clientSchema.index({
  organizationId: 1,
  status: 1,
  deletedAt: 1,
});

clientSchema.methods.isActive = function () {
  return (
    this.status === 'ACTIVE' &&
    !this.deletedAt
  );
};

clientSchema.methods.softDelete = function (
  userId = null
) {
  this.deletedAt = new Date();
  this.deletedBy = userId;
  this.status = 'ARCHIVED';
};

clientSchema.methods.toSafeObject = function () {
  return this.toObject();
};

export const Client = mongoose.model(
  'Client',
  clientSchema
);