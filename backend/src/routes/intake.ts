import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { generateJobNumber } from "../services/jobService";
import { generateIntakeToken, generateIntakeLink, generateIntakeSMS } from "../services/intakeService";
import { sendSMS, isSMSServiceConfigured } from "../services/smsService";

export const intakeRouter = Router();

/**
 * POST /api/intake/job
 * Customer intake form submission endpoint
 * This is where the intake form (from SMS link) would submit.
 * 
 * Accepts:
 * - contactName, contactPhone, contactEmail
 * - jobSiteAddress (line1, line2, city, state, postalCode, country)
 * - billingName, billingAddress (line1, line2, city, state, postalCode, country)
 * - billingEmail, billingPhone
 * - businessCardImageUrl (optional)
 * - customerId (optional - if existing customer)
 */
intakeRouter.post("/job", async (req: Request, res: Response) => {
  try {
    const {
      // Contact info
      contactName,
      contactPhone,
      contactEmail,
      // Job site address
      jobSiteAddressLine1,
      jobSiteAddressLine2,
      jobSiteCity,
      jobSiteState,
      jobSitePostalCode,
      jobSiteCountry,
      // Billing info
      billingName,
      billingAddressLine1,
      billingAddressLine2,
      billingCity,
      billingState,
      billingPostalCode,
      billingCountry,
      billingEmail,
      billingPhone,
      // Optional
      businessCardImageUrl,
      customerId, // If this is an existing customer
      notes,
    } = req.body;

    // Validation
    if (!contactName || !contactPhone) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Contact name and phone are required",
        },
      });
    }

    if (!jobSiteAddressLine1 || !jobSiteCity || !jobSiteState || !jobSitePostalCode) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Job site address (line1, city, state, postalCode) is required",
        },
      });
    }

    if (!billingName || !billingAddressLine1 || !billingCity || !billingState || !billingPostalCode) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Billing address (name, line1, city, state, postalCode) is required",
        },
      });
    }

    // Find or create customer
    let customer;
    if (customerId) {
      customer = await prisma.customer.findUnique({
        where: { id: customerId },
      });
      if (!customer) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Customer not found",
          },
        });
      }
    } else {
      // Create new customer
      customer = await prisma.customer.create({
        data: {
          name: contactName.trim(),
          phone: contactPhone.trim(),
          primaryEmail: contactEmail?.trim() || null,
          notes: notes?.trim() || null,
        },
      });
    }

    // Find or create billing profile
    let billingProfile = await prisma.billingProfile.findFirst({
      where: {
        customerId: customer.id,
        billingName: billingName.trim(),
        billingAddressLine1: billingAddressLine1.trim(),
        city: billingCity.trim(),
        state: billingState.trim(),
        postalCode: billingPostalCode.trim(),
      },
    });

    if (!billingProfile) {
      // Check if there are any existing billing profiles for this customer
      const existingProfiles = await prisma.billingProfile.findMany({
        where: { customerId: customer.id },
      });

      billingProfile = await prisma.billingProfile.create({
        data: {
          customerId: customer.id,
          label: existingProfiles.length === 0 ? "Main Office" : null,
          billingName: billingName.trim(),
          billingAddressLine1: billingAddressLine1.trim(),
          billingAddressLine2: billingAddressLine2?.trim() || null,
          city: billingCity.trim(),
          state: billingState.trim(),
          postalCode: billingPostalCode.trim(),
          country: billingCountry?.trim() || "USA",
          billingEmail: billingEmail?.trim() || null,
          billingPhone: billingPhone?.trim() || null,
          businessCardImageUrl: businessCardImageUrl?.trim() || null,
          isDefault: existingProfiles.length === 0, // First profile is default
        },
      });
    }

    // Generate job number
    const jobNumber = await generateJobNumber();

    // Create job
    const job = await prisma.job.create({
      data: {
        jobNumber,
        customerId: customer.id,
        billingProfileId: billingProfile.id,
        contactName: contactName.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail?.trim() || null,
        jobSiteAddressLine1: jobSiteAddressLine1.trim(),
        jobSiteAddressLine2: jobSiteAddressLine2?.trim() || null,
        city: jobSiteCity.trim(),
        state: jobSiteState.trim(),
        postalCode: jobSitePostalCode.trim(),
        country: jobSiteCountry?.trim() || "USA",
        status: "lead",
        notes: notes?.trim() || null,
      },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            primaryEmail: true,
          },
        },
        billingProfile: true,
      },
    });

    res.status(201).json({
      data: {
        job,
        customer: {
          id: customer.id,
          name: customer.name,
        },
        billingProfile: {
          id: billingProfile.id,
          billingName: billingProfile.billingName,
        },
      },
    });
  } catch (error: any) {
    console.error("Error processing intake:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to process intake",
      },
    });
  }
});

/**
 * POST /api/intake/generate-link
 * Generate an intake link for sending to a customer via SMS
 * 
 * Body:
 * - customerId (optional) - If existing customer
 * - customerName (optional) - For personalized SMS
 * - phoneNumber (optional) - Phone number to send to
 */
intakeRouter.post("/generate-link", async (req: Request, res: Response) => {
  try {
    const { customerId, customerName, phoneNumber } = req.body;
    const baseUrl = process.env.APP_BASE_URL || "http://localhost:4000";

    // Verify customer exists if customerId provided
    if (customerId) {
      const customer = await prisma.customer.findUnique({
        where: { id: customerId },
      });
      if (!customer) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Customer not found",
          },
        });
      }
    }

    // Generate token and link
    const token = generateIntakeToken();
    const link = generateIntakeLink(baseUrl, token);
    const smsText = generateIntakeSMS(link, customerName);

    res.json({
      data: {
        token,
        link,
        smsText,
        phoneNumber: phoneNumber || null,
        customerId: customerId || null,
      },
    });
  } catch (error: any) {
    console.error("Error generating intake link:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to generate intake link",
      },
    });
  }
});

/**
 * GET /api/intake/sms-status
 * Check if SMS service is configured
 */
intakeRouter.get("/sms-status", async (req: Request, res: Response) => {
  try {
    res.json({
      data: {
        configured: isSMSServiceConfigured(),
      },
    });
  } catch (error: any) {
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to check SMS status",
      },
    });
  }
});

/**
 * POST /api/intake/send-sms
 * Send intake link via SMS using Twilio
 * 
 * Body:
 * - phoneNumber (required) - Phone number to send to
 * - message (required) - SMS message text
 * - customerId (optional) - For tracking
 */
intakeRouter.post("/send-sms", async (req: Request, res: Response) => {
  try {
    const { phoneNumber, message, customerId } = req.body;

    if (!phoneNumber) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "phoneNumber is required",
        },
      });
    }

    if (!message) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "message is required",
        },
      });
    }

    if (!isSMSServiceConfigured()) {
      return res.status(400).json({
        error: {
          code: "NOT_CONFIGURED",
          message: "SMS service is not configured. Twilio credentials required.",
        },
      });
    }

    const result = await sendSMS(phoneNumber, message);

    if (result.success) {
      res.json({
        data: {
          messageSid: result.messageSid,
          phoneNumber,
          customerId: customerId || null,
        },
        message: "SMS sent successfully",
      });
    } else {
      res.status(500).json({
        error: {
          code: "SEND_FAILED",
          message: result.error || "Failed to send SMS",
        },
      });
    }
  } catch (error: any) {
    console.error("Error sending SMS:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message || "Failed to send SMS",
      },
    });
  }
});

