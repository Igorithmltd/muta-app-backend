const { OAuth2Client } = require("google-auth-library");
const sendEmail = require("../util/emailService");
const BaseService = require("./base");
const { activeAccessFilter } = require("../util/subscriptionAccess");
const { accountBlock, markSignedIn, blockForUserId } = require("../util/accountStatus");
const UserModel = require("../models/user.model");
const { empty } = require("../util");
const jwt = require("jsonwebtoken");
const validateData = require("../util/validate");
const {
  generateOTP,
  verifyRefreshToken,
  signAccessToken,
  formatNotificationTime,
  getWeightImprovementTipsByWeight,
  getClientGrowthDateRanges,
  getWeekRange,
} = require("../util/helper");
const { EXPIRES_AT, ANALYSIS_RANGES } = require("../util/constants");
const NuggetModel = require("../models/nugget.model");
const DietModel = require("../models/diet.model");
const WorkoutPlanModel = require("../models/workoutPlan.model");
const PlanModel = require("../models/plan.model");
const CouponModel = require("../models/coupon.model");
const SleepEntryModel = require("../models/sleep-entry.model");
const MessageModel = require("../models/message.model");
const WaterEntryModel = require("../models/water-entry.model");
const NotificationModel = require("../models/notification.model");
const SubscriptionModel = require("../models/subscription.model");
const { sendPushNotification } = require("./firebase.service");
const PaystackService = require("./paystack.service");
const CallLogModel = require("../models/call-log.model");
const mongoose = require("mongoose");
const ChallengeActionModel = require("../models/challengeAction.model");
const DietActionModel = require("../models/dietAction.model");
const FavoriteProductModel = require("../models/favorite.model");
const OrderModel = require("../models/order.model");
const WorkoutPlanActionModel = require("../models/workoutPlanAction.model");
const VerificationApplicationModel = require("../models/verification-applications.model");
const CoachGuidanceModel = require("../models/coach-guidance.model");
const otpSend = require("../util/otpSend");
const paystackAxios = require("./paystack.client.service");
const ChatRoomModel = require("../models/chatModel");
const CouponBalanceModel = require("../models/couponBalance");
const { deleteUserCascade } = require("../util/deleteUser");
const { notifyUser } = require("../util/notify");

class UserService extends BaseService {
  async createUser(req) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const post = req.body;

      const validateRule = {
        email: "email|required",
        password: "string|required",
        phoneNumber: "string|required",
        userType: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        "email.email": "Please provide a valid :attribute.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      // Find user by email OR phone
      let user = await UserModel.findOne({
        $or: [{ email: post.email }, { phoneNumber: post.phoneNumber || "" }],
      }).session(session);

      if (user && user.isVerified) {
        await session.abortTransaction();
        session.endSession();

        return BaseService.sendFailedResponse({
          error: "User already exists. Please login",
        });
      }

      const [_, otpEmail] = generateOTP();

      const expiresAt = new Date(Date.now() + EXPIRES_AT);

      // CASE 1: User exists but not verified
      if (user && !user.isVerified) {
        user.email = post.email;
        user.phoneNumber = post.phoneNumber;
        user.password = post.password;
        user.userType = post.userType;

        user.otp = otpEmail;
        user.otpExpiresAt = expiresAt;

        await user.save({ session });
      } else {
        // CASE 2: New user
        user = new UserModel({
          ...post,
          servicePlatform: "local",
          otp: otpEmail,
          otpExpiresAt: expiresAt,
        });

        await user.save({ session });
      }

      // Send Email OTP
      const emailHtml = `
      <div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
          <tr>
            <td align="center">
              
              <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">
                
                <!-- Header -->
                <tr>
                  <td style="background:#38bdf8; padding:20px; text-align:center;">
                    <h1 style="margin:0; color:#ffffff; font-size:20px;">
                      Verify Your Email Address
                    </h1>
                  </td>
                </tr>
    
                <!-- Body -->
                <tr>
                  <td style="padding:30px 25px; color:#444;">
                    
                    <p style="margin:0 0 10px;">
                      Hi <strong>${post.email}</strong>,
                    </p>
    
                    <p style="margin:0 0 15px;">
                      Welcome! To complete your signup, please use the One-Time Password (OTP) below to verify your email address.
                    </p>
    
                    <!-- OTP Box -->
                    <div style="text-align:center; margin:20px 0;">
                      <span style="
                        display:inline-block;
                        padding:14px 28px;
                        background:#e0f2fe;
                        color:#0369a1;
                        font-size:22px;
                        font-weight:bold;
                        letter-spacing:4px;
                        border-radius:8px;
                      ">
                        ${otpEmail}
                      </span>
                    </div>
    
                    <p style="margin:20px 0;">
                      This code is valid for a limited time. Please do not share it with anyone for security reasons.
                    </p>
    
                    <p style="font-size:12px; color:#999; text-align:center;">
                      If you did not request this, you can safely ignore this email.
                    </p>
    
                  </td>
                </tr>
    
                <!-- Footer -->
                <tr>
                  <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
                    © ${new Date().getFullYear()} Your App. All rights reserved.
                  </td>
                </tr>
    
              </table>
    
            </td>
          </tr>
        </table>
      </div>
    `;

      await sendEmail({
        subject: "Verify Your email",
        to: post.email,
        html: emailHtml,
      });

      await session.commitTransaction();
      session.endSession();

      return BaseService.sendSuccessResponse({
        message: "Registration Successful. Verify your OTP",
      });
    } catch (error) {
      await session.abortTransaction();
      session.endSession();

      console.log(error);

      return BaseService.sendFailedResponse({
        error: "Something went wrong",
      });
    }
  }
  async googleSignup(req, res) {
    try {
      const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
      const client = new OAuth2Client(GOOGLE_CLIENT_ID);

      const post = req.body;

      const validateRule = {
        idToken: "string|required",
        userType: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const ticket = await client.verifyIdToken({
        idToken: post.idToken,
        audience: GOOGLE_CLIENT_ID,
      });

      const payload = ticket.getPayload();
      const {
        sub: googleId,
        email,
        name,
        picture,
        given_name,
        family_name,
      } = payload;

      const username = email
        ? email.split("@")[0]
        : name?.replace(/\s+/g, "").toLowerCase();

      const firstName = given_name || name?.split(" ")[0] || "";
      const lastName = family_name || name?.split(" ").slice(1).join(" ") || "";

      // Check if user exists in DB, otherwise create (pseudo code)
      const userWithSub = await UserModel.findOne({
        $or: [{ googleId }, { email }],
      });

      if (userWithSub) {
        const block = accountBlock(userWithSub);
        if (block) return BaseService.sendFailedResponse({ error: block.error, code: block.code }, 403);
        await markSignedIn(userWithSub);
        const accessToken = await userWithSub.generateAccessToken(
          process.env.ACCESS_TOKEN_SECRET || ""
        );
        const refreshToken = await userWithSub.generateRefreshToken(
          process.env.REFRESH_TOKEN_SECRET || ""
        );
        return BaseService.sendSuccessResponse({
          message: accessToken,
          user: userWithSub,
          refreshToken,
        });
      }

      const userObject = {
        googleId,
        firstName,
        lastName,
        username,
        email,
        image: { imageUrl: picture, publicId: "" },
        isVerified: true,
        servicePlatform: "google",
        userType: post.userType,
      };

      const newUser = new UserModel(userObject);

      await newUser.save();

      // Generate your own JWT/session token
      const accessToken = await newUser.generateAccessToken(
        process.env.ACCESS_TOKEN_SECRET || ""
      );

      const refreshToken = await newUser.generateRefreshToken(
        process.env.REFRESH_TOKEN_SECRET || ""
      );

      // Send OTP email
      const emailHtml = `
  <div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
      <tr>
        <td align="center">
          
          <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">
            
            <!-- Header -->
            <tr>
              <td style="background:#38bdf8; padding:20px; text-align:center;">
                <h1 style="margin:0; color:#ffffff; font-size:20px;">
                  Registration Successful
                </h1>
              </td>
            </tr>

            <!-- Body -->
            <tr>
              <td style="padding:30px 25px; color:#444;">
                
                <p style="margin:0 0 10px;">
                  Hi <strong>${newUser.email}</strong>,
                </p>

                <p style="margin:0 0 15px;">
                  Your account has been successfully created.
                </p>

                <p style="margin:0 0 20px;">
                  Welcome aboard! You can now explore all the features available and start your journey with us.
                </p>

                <!-- CTA Button -->
                <div style="text-align:center; margin:25px 0;">
                  <a href="https://muta.fit" style="
                    display:inline-block;
                    padding:12px 24px;
                    background:#38bdf8;
                    color:#ffffff;
                    text-decoration:none;
                    border-radius:25px;
                    font-weight:bold;
                    font-size:14px;
                  ">
                    Get Started
                  </a>
                </div>

                <p style="font-size:12px; color:#999; text-align:center;">
                  If you did not create this account, please contact support immediately.
                </p>

              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
                © ${new Date().getFullYear()} Your App. All rights reserved.
              </td>
            </tr>

          </table>

        </td>
      </tr>
    </table>
  </div>
       `;

      await sendEmail({
        subject: "Welcome to Muta App",
        to: newUser.email,
        html: emailHtml,
      });

      return BaseService.sendSuccessResponse({
        message: accessToken,
        user: newUser,
        refreshToken,
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async appleSignup(req, res) {
    try {
      const {
        authorizationCode, // The authorization code from Apple
        idToken, // The id_token from Apple (used to extract user info)
        userType, // The type of user (e.g., admin, regular)
      } = req.body;

      // Replace with your Apple OAuth credentials
      const APPLE_CLIENT_ID = process.env.APPLE_CLIENT_ID; // Your Apple Service ID (client ID)
      const APPLE_CLIENT_SECRET = process.env.APPLE_CLIENT_SECRET; // Your Apple Client Secret (generated from Apple Developer Console)
      const APPLE_TEAM_ID = process.env.APPLE_TEAM_ID; // Your Apple Team ID (from Apple Developer Console)
      const APPLE_KEY_ID = process.env.APPLE_KEY_ID; // Your Key ID from Apple (from the private key you uploaded in Apple Developer Console)

      // 1. Validate the incoming data (similar to Google signup validation)
      const validateRule = {
        authorizationCode: "string|required",
        idToken: "string|required",
        userType: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
      };

      const validateResult = validateData(
        req.body,
        validateRule,
        validateMessage
      );

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      // 2. Decode the ID Token (optional but useful for debugging)
      const decodedToken = jwt.decode(idToken, { complete: true });
      console.log("Decoded Apple ID Token:", decodedToken);

      // 3. Exchange authorization code for access and refresh tokens
      const tokenResponse = await axios.post(
        "https://appleid.apple.com/auth/token",
        null,
        {
          params: {
            client_id: APPLE_CLIENT_ID,
            client_secret: APPLE_CLIENT_SECRET,
            code: authorizationCode,
            grant_type: "authorization_code",
            redirect_uri: "https://yourdomain.com/auth/apple/callback", // Replace with your actual redirect URI
          },
        }
      );

      const {
        access_token,
        refresh_token,
        id_token: newIdToken,
      } = tokenResponse.data;

      // 4. Decode the new ID token to get user information
      const payload = jwt.decode(newIdToken);
      const {
        sub: appleId,
        email,
        given_name,
        family_name,
        name,
        picture,
      } = payload;

      // 5. Generate a username based on email or name
      const username = email
        ? email.split("@")[0]
        : name.replace(/\s+/g, "").toLowerCase();

      // 6. Extract first and last names
      const firstName = given_name || name.split(" ")[0];
      const lastName = family_name || name.split(" ").slice(1).join(" ");

      // 7. Check if the user already exists in the database
      const userWithAppleId = await UserModel.findOne({
        $or: [{ appleId }, { email }],
      });

      if (userWithAppleId) {
        const block = accountBlock(userWithAppleId);
        if (block) return BaseService.sendFailedResponse({ error: block.error, code: block.code }, 403);
        await markSignedIn(userWithAppleId);
        // If the user already exists, generate JWT tokens
        const accessToken = await userWithAppleId.generateAccessToken(
          process.env.ACCESS_TOKEN_SECRET || ""
        );
        const refreshToken = await userWithAppleId.generateRefreshToken(
          process.env.REFRESH_TOKEN_SECRET || ""
        );

        return BaseService.sendSuccessResponse({
          message: accessToken,
          user: userWithAppleId,
          refreshToken,
        });
      }

      // 8. Create a new user if the user doesn't exist
      const userObject = {
        appleId,
        firstName,
        lastName,
        username,
        email,
        image: { imageUrl: picture || "", publicId: "" }, // Apple profile image (optional)
        isVerified: true,
        servicePlatform: "apple", // Mark this user as using the "Apple" service for signup
        userType, // You can pass userType from the frontend (e.g., "admin", "regular")
      };

      // 9. Create a new user in the database
      const newUser = new UserModel(userObject);

      await newUser.save();

      // 10. Generate JWT tokens for the newly created user
      const accessToken = await newUser.generateAccessToken(
        process.env.ACCESS_TOKEN_SECRET || ""
      );
      const refreshToken = await newUser.generateRefreshToken(
        process.env.REFRESH_TOKEN_SECRET || ""
      );

      // 11. Send a welcome email or confirmation email to the user
      const emailHtml = `
      <div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
          <tr>
            <td align="center">
              
              <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">
                
                <!-- Header -->
                <tr>
                  <td style="background:#38bdf8; padding:20px; text-align:center;">
                    <h1 style="margin:0; color:#ffffff; font-size:20px;">
                      Registration Successful
                    </h1>
                  </td>
                </tr>
    
                <!-- Body -->
                <tr>
                  <td style="padding:30px 25px; color:#444;">
                    
                    <p style="margin:0 0 10px;">
                      Hi <strong>${newUser.email}</strong>,
                    </p>
    
                    <p style="margin:0 0 15px;">
                      Your account has been successfully created.
                    </p>
    
                    <p style="margin:0 0 20px;">
                      Welcome aboard! You can now explore all the features available and start your journey with us.
                    </p>
    
                    <!-- CTA Button -->
                    <div style="text-align:center; margin:25px 0;">
                      <a href="https://muta.fit" style="
                        display:inline-block;
                        padding:12px 24px;
                        background:#38bdf8;
                        color:#ffffff;
                        text-decoration:none;
                        border-radius:25px;
                        font-weight:bold;
                        font-size:14px;
                      ">
                        Get Started
                      </a>
                    </div>
    
                    <p style="font-size:12px; color:#999; text-align:center;">
                      If you did not create this account, please contact support immediately.
                    </p>
    
                  </td>
                </tr>
    
                <!-- Footer -->
                <tr>
                  <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
                    © ${new Date().getFullYear()} Your App. All rights reserved.
                  </td>
                </tr>
    
              </table>
    
            </td>
          </tr>
        </table>
      </div>
    `;

      await sendEmail({
        subject: "Welcome to Muta App",
        to: newUser.email,
        html: emailHtml,
      });

      // 12. Send the success response with the access token, user info, and refresh token
      return BaseService.sendSuccessResponse({
        message: accessToken,
        user: newUser,
        refreshToken,
      });
    } catch (error) {
      console.error("Apple Sign-Up Error:", error);
      return BaseService.sendFailedResponse({
        error: "Something went wrong with the Apple Sign-Up process.",
      });
    }
  }
  async verifyOTP(req) {
    try {
      const post = req.body;

      const validateRule = {
        email: "email|required",
        // phoneNumber: "string|required",
        otp: "string|required",
        // otpPhoneNumber: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        "email.email": "Please provide a valid :attribute.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const { email, otp, phoneNumber, otpPhoneNumber } = post;

      const user = await UserModel.findOne({ email });

      if (!user) {
        return BaseService.sendFailedResponse({
          error: "User not found",
        });
      }

      if (user.isVerified) {
        return BaseService.sendFailedResponse({
          error: "User already verified",
        });
      }

      if (!user.otp) {
        return BaseService.sendFailedResponse({
          error: "OTP not found",
        });
      }

      if (user.otpExpiresAt < new Date()) {
        return BaseService.sendFailedResponse({
          error: "OTP expired",
        });
      }

      if (user.otp !== otp.trim()) {
        return BaseService.sendFailedResponse({
          error: "Invalid email OTP",
        });
      }

      user.isVerified = true;
      user.otp = null;
      user.otpExpiresAt = null;

      await user.save();

      const block = accountBlock(user);
      if (block) return BaseService.sendFailedResponse({ error: block.error, code: block.code }, 403);
      await markSignedIn(user);

      const accessToken = await user.generateAccessToken(
        process.env.ACCESS_TOKEN_SECRET
      );

      const refreshToken = await user.generateRefreshToken(
        process.env.REFRESH_TOKEN_SECRET
      );

      const emailHtml = `
<div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
    <tr>
      <td align="center">
        <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">
          
          <!-- Header -->
          <tr>
            <td style="background:#38bdf8; padding:20px; text-align:center;">
              <h1 style="margin:0; color:#ffffff; font-size:20px;">Email Verified</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:30px 25px; color:#444;">
              <p style="margin:0 0 10px;">Hi <strong>${email}</strong>,</p>
              <p style="margin:0 0 15px;">Congratulations! Your email has been successfully verified.</p>
              <p style="margin:0 0 20px;">You can now access all the features of your account and get started with your journey.</p>

              <!-- CTA Button -->
              <div style="text-align:center; margin:25px 0;">
                <a href="https://muta.fit" style="
                  display:inline-block;
                  padding:12px 24px;
                  background:#38bdf8;
                  color:#ffffff;
                  text-decoration:none;
                  border-radius:25px;
                  font-weight:bold;
                  font-size:14px;
                ">
                  Go to Dashboard
                </a>
              </div>

              <p style="font-size:12px; color:#999; text-align:center;">
                If you did not verify this account, please contact support immediately.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
              © ${new Date().getFullYear()} Your App. All rights reserved.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</div>
      `;

      await sendEmail({
        subject: "Email Verification",
        to: email,
        html: emailHtml,
      });

      return BaseService.sendSuccessResponse({
        message: "Verification successful",
        accessToken,
        refreshToken,
        user,
      });
    } catch (error) {
      console.log(error);

      return BaseService.sendFailedResponse({
        error: "Verification failed",
      });
    }
  }
  async loginUser(req, res) {
    try {
      const post = req.body;
      const { email, password, phoneNumber, userType } = post;

      const validateRule = {
        userType: "string|required",
        password: "string|required",
      };
      const validateMessage = {
        required: ":attribute is required",
        string: ":attribute must be a string",
        "email.email": "Please provide a valid :attribute.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);
      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      if (!email && !phoneNumber) {
        return BaseService.sendFailedResponse({
          error: "Please provide email or phone number to login",
        });
      }

      const userExists = await UserModel.findOne({
        userType,
        $or: [{ email: email }, { phoneNumber: email }],
      });

      if (!userExists) {
        return BaseService.sendFailedResponse({
          error: "User not found. Please register as a new user",
        });
      }

      if (!userExists.isVerified) {
        return BaseService.sendFailedResponse(
          {
            error: "User is not found. Please create an account",
            // error: "Email is not verified. Please verifiy your email",
          },
          405
        );
      }

      const platform = userExists.servicePlatform;
      const isPasswordLogin = !!password;

      if (userExists.servicePlatform === "google") {
        // If the user signed up via Google, prevent local login attempt
        if (password) {
          return BaseService.sendFailedResponse({
            error:
              "This account was created using Google. Please log in using Google.",
          });
        }
      }

      if (userExists.servicePlatform === "local") {
        if (!userExists.password) {
          return BaseService.sendFailedResponse({
            error:
              "Account created via a different platform. Please use the appropriate platform to log in.",
          });
        }

        // Check if the provided password matches the stored password
        if (!(await userExists.comparePassword(password))) {
          return BaseService.sendFailedResponse({
            error: "Wrong email or password",
          });
        }
      }

      // if (!(await userExists.comparePassword(password))) {
      //   return BaseService.sendFailedResponse({
      //     error: "Wrong email or password",
      //   });
      // }

      if (userExists.userType === "admin") {
        if (userExists.isAdminActive === false) {
          return BaseService.sendFailedResponse({
            error: "This admin account has been deactivated",
          }, 403);
        }
        // Optional two-factor for admins (#17)
        if (String(process.env.ADMIN_2FA_ENABLED).toLowerCase() === "true") {
          await UserService.sendAdmin2FACode(userExists);
          const twoFactorToken = jwt.sign(
            { id: userExists._id, purpose: "admin-2fa" },
            process.env.ACCESS_TOKEN_SECRET,
            { expiresIn: "10m" }
          );
          return BaseService.sendSuccessResponse({
            message: "A verification code has been sent to your email",
            twoFactorRequired: true,
            twoFactorToken,
          });
        }
        userExists.lastLoginAt = new Date();
        await userExists.save();
      }

      if(userExists.status === "inactive") {
        return BaseService.sendFailedResponse({
          error: "This account is inactive. Please contact support.",
        }, 403);
      }

      // Never send the password hash back
      return UserService.issueLoginTokens(userExists);
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse({ error });
    }
  }
  /**
   * Admin two-factor step 2 (#17). Body: { twoFactorToken, otp }.
   * Enabled with ADMIN_2FA_ENABLED=true — /auth/login then returns
   * { twoFactorRequired: true, twoFactorToken } for admins instead of tokens.
   */
  async verifyAdmin2FA(req) {
    try {
      const { twoFactorToken, otp } = req.body || {};
      if (!twoFactorToken || !otp) {
        return BaseService.sendFailedResponse({ error: "twoFactorToken and otp are required" });
      }
      let decoded;
      try {
        decoded = jwt.verify(twoFactorToken, process.env.ACCESS_TOKEN_SECRET);
      } catch (e) {
        return BaseService.sendFailedResponse({ error: "Your verification session has expired. Please log in again." }, 401);
      }
      if (decoded.purpose !== "admin-2fa") {
        return BaseService.sendFailedResponse({ error: "Invalid verification token" }, 401);
      }

      const admin = await UserModel.findById(decoded.id).select("+twoFactorOtp +twoFactorOtpExpiresAt");
      if (!admin || admin.userType !== "admin" || admin.isAdminActive === false) {
        return BaseService.sendFailedResponse({ error: "Admin not found" }, 401);
      }
      if (!admin.twoFactorOtp || !admin.twoFactorOtpExpiresAt || admin.twoFactorOtpExpiresAt < new Date()) {
        return BaseService.sendFailedResponse({ error: "The code has expired. Please request a new one." });
      }
      const bcrypt = require("bcrypt");
      const ok = await bcrypt.compare(String(otp), admin.twoFactorOtp);
      if (!ok) {
        return BaseService.sendFailedResponse({ error: "Invalid verification code" });
      }

      admin.twoFactorOtp = undefined;
      admin.twoFactorOtpExpiresAt = undefined;
      admin.lastLoginAt = new Date();
      await admin.save();

      return UserService.issueLoginTokens(admin);
    } catch (error) {
      console.error("verifyAdmin2FA error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  async resendAdmin2FA(req) {
    try {
      const { twoFactorToken } = req.body || {};
      let decoded;
      try {
        decoded = jwt.verify(twoFactorToken, process.env.ACCESS_TOKEN_SECRET);
      } catch (e) {
        return BaseService.sendFailedResponse({ error: "Your verification session has expired. Please log in again." }, 401);
      }
      if (decoded.purpose !== "admin-2fa") {
        return BaseService.sendFailedResponse({ error: "Invalid verification token" }, 401);
      }
      const admin = await UserModel.findById(decoded.id);
      if (!admin || admin.userType !== "admin") {
        return BaseService.sendFailedResponse({ error: "Admin not found" }, 401);
      }
      await UserService.sendAdmin2FACode(admin);
      return BaseService.sendSuccessResponse({ message: "A new code has been sent to your email" });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  static async sendAdmin2FACode(admin) {
    const bcrypt = require("bcrypt");
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    admin.twoFactorOtp = await bcrypt.hash(code, 10);
    admin.twoFactorOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await admin.save();
    await sendEmail({
      to: admin.email,
      subject: "Your MutaFit admin login code",
      html: `<p>Your MutaFit admin verification code is <b style="font-size:20px">${code}</b>.</p><p>It expires in 10 minutes. If you did not try to log in, change your password immediately.</p>`,
    });
  }

  static async issueLoginTokens(user) {
    const block = accountBlock(user);
    if (block) return BaseService.sendFailedResponse({ error: block.error, code: block.code }, 403);
    await markSignedIn(user);
    const accessToken = await user.generateAccessToken(process.env.ACCESS_TOKEN_SECRET || "");
    const refreshToken = await user.generateRefreshToken(process.env.REFRESH_TOKEN_SECRET || "");
    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.otp;
    delete safeUser.twoFactorOtp;
    delete safeUser.twoFactorOtpExpiresAt;
    if (safeUser.userType === "admin") {
      safeUser.adminRole = safeUser.adminRole || "super_admin";
    }
    return BaseService.sendSuccessResponse({
      message: accessToken,
      user: safeUser,
      refreshToken,
    });
  }
  async getUser(req) {
    try {
      const userId = req.user.id;

      let userDetails = {};
      userDetails = await UserModel.findById(userId).select(
        "-password -otp -otpPhonenumber"
      );

      if (empty(userDetails)) {
        return BaseService.sendFailedResponse({
          error: "Something went wrong trying to fetch your account.",
        });
      }

      userDetails = userDetails.toObject();

      if (userDetails.userType == "coach") {
        const coachVerificationStatus =
          await VerificationApplicationModel.findOne({ userId });

        // isVerifiedCoach stays a boolean; the request status is separate.
        userDetails.verificationStatus = coachVerificationStatus?.status || "not_submitted";
        userDetails.isVerifiedCoach =
          coachVerificationStatus?.status === "approved" && userDetails.isVerifiedCoach === true;
        if (coachVerificationStatus?.status === "rejected") {
          userDetails.verificationRejectReason = coachVerificationStatus.rejectReason || null;
        }
        if (coachVerificationStatus?.status === "revoked") {
          userDetails.verificationRevokeReason = coachVerificationStatus.revokeReason || null;
        }
      }

      return BaseService.sendSuccessResponse({ message: userDetails });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async forgotPassword(req, res) {
    try {
      const { email } = req.body;

      // Validate email
      if (!email) {
        return BaseService.sendFailedResponse({ error: "Email is required" });
      }

      const userExists = await UserModel.findOne({ email });
      if (!userExists) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }
      // Generate OTP
      const [_, otp] = generateOTP();
      userExists.otp = otp;
      userExists.otpExpiresAt = Date.now() + 10 * 60 * 1000; // OTP valid for 10 minutes
      await userExists.save();
      // Send OTP email
      const emailHtml = `
      <div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
          <tr>
            <td align="center">
              <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">
                
                <!-- Header -->
                <tr>
                  <td style="background:#38bdf8; padding:20px; text-align:center;">
                    <h1 style="margin:0; color:#ffffff; font-size:20px;">Password Reset Request</h1>
                  </td>
                </tr>
      
                <!-- Body -->
                <tr>
                  <td style="padding:30px 25px; color:#444;">
                    <p style="margin:0 0 10px;">Hi <strong>${email}</strong>,</p>
                    <p style="margin:0 0 15px;">We received a request to reset your password.</p>
                    <p style="margin:0 0 20px; font-size:18px; font-weight:bold; text-align:center; background:#e0f2fe; padding:10px 0; border-radius:6px;">
                      ${otp}
                    </p>
                    <p style="margin:0 0 15px;">Enter this code in the app to reset your password. If you did not request this, you can safely ignore this email.</p>
      
                    <p style="font-size:12px; color:#999; text-align:center;">
                      If you didn't request a password reset, please ignore this email.
                    </p>
                  </td>
                </tr>
      
                <!-- Footer -->
                <tr>
                  <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
                    © ${new Date().getFullYear()} Your App. All rights reserved.
                  </td>
                </tr>
      
              </table>
            </td>
          </tr>
        </table>
      </div>
      `;

      await sendEmail({
        subject: "Password Reset Request",
        to: email,
        html: emailHtml,
      });
      // Send response
      return BaseService.sendSuccessResponse({
        message: "Password Reset Request Successful",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error });
    }
  }
  async resetPassword(req, res) {
    try {
      const post = req.body;

      const validateRule = {
        email: "email|required",
        password: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        "email.email": "Please provide a valid :attribute.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const { email, password } = post;

      const userExists = await UserModel.findOne({ email });
      if (empty(userExists)) {
        return BaseService.sendFailedResponse({
          error: "User not found. Please try again later",
        });
      }

      // if (userExists.otpExpiresAt < new Date()) {
      //   return BaseService.sendFailedResponse({ error: "OTP expired" });
      // }

      // if (await userExists.comparePassword(password)) {
      //   return BaseService.sendFailedResponse({
      //     error: "New password cannot be the same as the old password",
      //   });
      // }

      userExists.password = password;
      if (
        userExists.servicePlatform == "google" ||
        userExists.servicePlatform == "apple"
      ) {
        userExists.servicePlatform = "both";
      }
      // userExists.markModified("password");
      await userExists.save();

      // Send OTP email
      const emailHtml = `
<div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
    <tr>
      <td align="center">
        <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">

          <!-- Header -->
          <tr>
            <td style="background:#38bdf8; padding:20px; text-align:center;">
              <h1 style="margin:0; color:#ffffff; font-size:20px;">Password Reset Successful</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:30px 25px; color:#444;">
              <p style="margin:0 0 10px;">Hi <strong>${email}</strong>,</p>
              <p style="margin:0 0 15px;">Your password has been reset successfully. You can now log in using your new password.</p>

              <!-- Optional CTA button -->
              <div style="text-align:center; margin:25px 0;">
                <a href="https://muta.fit" style="
                  display:inline-block;
                  padding:12px 24px;
                  background:#38bdf8;
                  color:#ffffff;
                  text-decoration:none;
                  border-radius:25px;
                  font-weight:bold;
                  font-size:14px;
                ">
                  Log In
                </a>
              </div>

              <p style="font-size:12px; color:#999; text-align:center;">
                If you did not perform this action, please contact support immediately.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
              © ${new Date().getFullYear()} Your App. All rights reserved.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</div>
      `;

      await sendEmail({
        subject: "Password Reset Confirmation",
        to: email,
        html: emailHtml,
      });

      return BaseService.sendSuccessResponse({
        message: "Password reset successfullly",
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({ error });
    }
  }
  async sendOTP(req) {
    try {
      const post = req.body;

      const validateRule = {
        email: "email|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        "email.email": "Please provide a valid :attribute.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const { email } = post;

      const userExists = await UserModel.findOne({ email });
      if (empty(userExists)) {
        return BaseService.sendFailedResponse({
          error: "User does not exist, Please try again later",
        });
      }

      const [_, otp1] = generateOTP();

      const expiresAt = new Date(Date.now() + EXPIRES_AT);

      userExists.otp = otp1;
      userExists.otpExpiresAt = expiresAt;
      await userExists.save();

      // Send OTP email
      const emailHtml = `
      <div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
          <tr>
            <td align="center">
              <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">
      
                <!-- Header -->
                <tr>
                  <td style="background:#38bdf8; padding:20px; text-align:center;">
                    <h1 style="margin:0; color:#ffffff; font-size:20px;">Verify Your Email</h1>
                  </td>
                </tr>
      
                <!-- Body -->
                <tr>
                  <td style="padding:30px 25px; color:#444;">
                    <p style="margin:0 0 10px;">Hi <strong>${email}</strong>,</p>
                    <p style="margin:0 0 15px;">Your One-Time Password (OTP) to complete email verification is:</p>
      
                    <p style="font-size:24px; font-weight:bold; text-align:center; margin:20px 0; color:#38bdf8;">
                      ${otp1}
                    </p>
      
                    <p style="font-size:12px; color:#999; text-align:center;">
                      If you did not request this, please ignore this email.
                    </p>
                  </td>
                </tr>
      
                <!-- Footer -->
                <tr>
                  <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
                    © ${new Date().getFullYear()} Your App. All rights reserved.
                  </td>
                </tr>
      
              </table>
            </td>
          </tr>
        </table>
      </div>
      `;

      await sendEmail({
        subject: "Verify Your email",
        to: email,
        html: emailHtml,
      });

      return BaseService.sendSuccessResponse({
        message: "Otp sent. Please verify your email",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error });
    }
  }
  async verifyEmail(req) {
    try {
      const post = req.body;

      const validateRule = {
        email: "email|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        "email.email": "Please provide a valid :attribute.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const { email } = post;

      const userExists = await UserModel.findOne({ email });
      if (!empty(userExists)) {
        return BaseService.sendFailedResponse({
          error: { message: "Email registered already", user: userExists },
        });
      }

      const newPost = new UserModel({
        email,
      });

      const [_, otp] = generateOTP();

      const expiresAt = new Date(Date.now() + EXPIRES_AT);

      newPost.otp = otp;
      newPost.otpExpiresAt = expiresAt;
      await newPost.save();

      // Send OTP email
      const emailHtml = `
<div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
    <tr>
      <td align="center">
        <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">

          <!-- Header -->
          <tr>
            <td style="background:#38bdf8; padding:20px; text-align:center;">
              <h1 style="margin:0; color:#ffffff; font-size:22px;">Verify Your Email</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:30px 25px; color:#444;">
              <p style="margin:0 0 10px;">Hi <strong>${email}</strong>,</p>
              <p style="margin:0 0 15px;">Here is your One-Time Password (OTP) to complete the verification:</p>

              <p style="font-size:24px; font-weight:bold; text-align:center; margin:20px 0; color:#38bdf8;">
                ${otp}
              </p>

              <p style="font-size:12px; color:#999; text-align:center;">
                If you did not request this, please ignore this email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
              © ${new Date().getFullYear()} Your App. All rights reserved.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</div>
      `;

      await sendEmail({
        subject: "Verify Your email",
        to: email,
        html: emailHtml,
      });

      return BaseService.sendSuccessResponse({
        message: "Registration Successful. Please verify your email",
        token: "",
      });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse({ error });
    }
  }
  async verifyPasswordOTP(req) {
    try {
      const post = req.body;

      const validateRule = {
        email: "email|required",
        otp: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        "email.email": "Please provide a valid :attribute.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const { email, otp } = post;

      const userExists = await UserModel.findOne({ email });
      if (empty(userExists)) {
        return BaseService.sendFailedResponse({
          error: "User not found. Please try again later",
        });
      }

      if (empty(userExists.otp)) {
        return BaseService.sendFailedResponse({ error: "OTP not found" });
      }

      if (userExists.otp !== otp) {
        return BaseService.sendFailedResponse({ error: "Invalid OTP" });
      }
      if (userExists.otpExpiresAt < new Date()) {
        return BaseService.sendFailedResponse({ error: "OTP expired" });
      }

      userExists.otp = "";
      userExists.otpExpiresAt = null;
      await userExists.save();

      // Send OTP email
      const emailHtml = `
<div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
    <tr>
      <td align="center">
        <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">

          <!-- Header -->
          <tr>
            <td style="background:#38bdf8; padding:20px; text-align:center;">
              <h1 style="margin:0; color:#ffffff; font-size:22px;">Password OTP Verified</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:30px 25px; color:#444;">
              <p style="margin:0 0 10px;">Hi <strong>${email}</strong>,</p>
              <p style="margin:0 0 15px;">Your password OTP has been successfully verified.</p>
              <p style="margin:0 0 15px;">You can now safely use your new password to log in.</p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
              © ${new Date().getFullYear()} Your App. All rights reserved.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</div>
      `;

      await sendEmail({
        subject: "Password Reset Verification",
        to: email,
        html: emailHtml,
      });

      return BaseService.sendSuccessResponse({
        message: "OTP verified successfullly",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error });
    }
  }
  async changePassword(req) {
    try {
      const post = req.body;

      const validateRule = {
        email: "email|required",
        oldPassword: "string|required",
        newPassword: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        "email.email": "Please provide a valid :attribute.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const { email, newPassword, oldPassword } = post;

      if (!oldPassword || !newPassword) {
        return BaseService.sendFailedResponse({
          error: "Both old and new passwords are required.",
        });
      }

      const userExists = await UserModel.findOne({ email });
      if (empty(userExists)) {
        return BaseService.sendFailedResponse({
          error: "User not found. Please try again later",
        });
      }

      const isMatch = await bcrypt.compare(oldPassword, user.password);
      if (!isMatch) {
        return BaseService.sendFailedResponse({
          error: "Old password is incorrect.",
        });
      }

      userExists.password = newPassword;
      // userExists.markModified("password");
      await userExists.save();

      // Send OTP email
      const emailHtml = `
      <div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
          <tr>
            <td align="center">
              <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">
      
                <!-- Header -->
                <tr>
                  <td style="background:#38bdf8; padding:20px; text-align:center;">
                    <h1 style="margin:0; color:#ffffff; font-size:22px;">Password Reset</h1>
                  </td>
                </tr>
      
                <!-- Body -->
                <tr>
                  <td style="padding:30px 25px; color:#444;">
                    <p style="margin:0 0 10px;">Hi <strong>${email}</strong>,</p>
                    <p style="margin:0 0 15px;">Your password has been successfully reset.</p>
                    <p style="margin:0 0 15px;">You can now log in with your new password.</p>
                  </td>
                </tr>
      
                <!-- Footer -->
                <tr>
                  <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
                    © ${new Date().getFullYear()} Your App. All rights reserved.
                  </td>
                </tr>
      
              </table>
            </td>
          </tr>
        </table>
      </div>
      `;

      await sendEmail({
        subject: "Password Reset Confirmation",
        to: email,
        html: emailHtml,
      });

      return BaseService.sendSuccessResponse({
        message: "Password reset successfullly",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error });
    }
  }
  async refreshToken(req, res) {
    try {
      const refreshToken = req.headers["x-refresh-token"]; // better than Authorization

      if (!refreshToken) {
        return BaseService.sendFailedResponse({
          error: "No refresh token provided",
        });
      }

      let decoded;
      try {
        decoded = verifyRefreshToken(refreshToken);
      } catch (err) {
        return BaseService.sendFailedResponse({
          error: "Invalid or expired refresh token",
        });
      }

      if (decoded.userType !== "admin") {
        const block = await blockForUserId(decoded.id);
        if (block) {
          return BaseService.sendFailedResponse({ error: block.error, code: block.code }, 403);
        }
      }

      const newAccessToken = signAccessToken({
        id: decoded.id,
        userType: decoded.userType,
      });

      // Optionally: set as Authorization header or return in body
      res.header("Authorization", `Bearer ${newAccessToken}`);

      return BaseService.sendSuccessResponse({
        message: newAccessToken,
      });
    } catch (err) {
      console.error("Refresh Token Error:", err);
      return BaseService.sendFailedResponse({
        error: "Something went wrong. Please try again later.",
      });
    }
  }
  async completeOnboarding(req) {
    try {
      const post = req.body;
      const userId = req.user.id;
      const userType = req.user.userType;

      let validateRule = {
        firstName: "string|required",
        // lastName: "string|required",
        gender: "string|required",
      };

      if (userType === "user") {
        // validateRule.age = "integer|required";
      } else if (userType === "coach") {
        validateRule.yearsOfExperience = "integer|required";
        validateRule.location = "string|required";
        // validateRule.lastName = "string|required";
      }

      const validateMessage = {
        required: ":attribute is required",
        string: ":attribute must be a string",
        integer: ":attribute must be a string",
        array: ":attribute must be an array",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const user = await UserModel.findById(userId);
      if (empty(user)) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      if (userType == "user") {
        if (
          post.fitnessLevel &&
          !["beginner", "intermediate", "advanced"].includes(post.fitnessLevel)
        ) {
          return BaseService.sendFailedResponse({
            error: "Invalid fitness level",
          });
        }
        if (post.focusArea && !Array.isArray(post.focusArea)) {
          return BaseService.sendFailedResponse({
            error: "Focus area must be an array",
          });
        }
      } else {
        if (post.specialty && !Array.isArray(post.specialty)) {
          return BaseService.sendFailedResponse({
            error: "Specialty must be an array",
          });
        }
      }
      const userExists = await UserModel.findById(userId);

      if (userExists.isRegistrationComplete) {
        return BaseService.sendSuccessResponse({
          message: "Onboarding completed successfully",
        });
      }

      const onboardingData = {
        age: post.age,
        gender: post.gender,
        firstName: post.firstName,
        lastName: post.lastName,
        ...(post.weight && { weight: post.weight }),
        ...(post.height && { height: post.height }),
        ...(post.focusArea && { focusArea: post.focusArea }),
        ...(post.fitnessLevel && { fitnessLevel: post.fitnessLevel }),
        ...(post.specialty && { specialty: post.specialty }),
        ...(post.location && { location: post.location }),
        ...(post.yearsOfExperience && {
          yearsOfExperience: post.yearsOfExperience,
        }),
        isRegistrationComplete: true,
      };

      await UserModel.findByIdAndUpdate(userId, onboardingData, { new: true });
      await NotificationModel.create({
        userId: userId,
        title: "Welcome to Muta App!",
        body: "Thank you for completing your onboarding process.",
      });
      if (user.deviceToken) {
        // const notificationData = {
        //   notification: receiverData,
        //   notificationType: "chat",
        // };

        sendPushNotification({
          deviceToken: user.deviceToken,
          title: "Welcome to Muta App!",
          body: "Thank you for completeting your onboarding process.",
        });
      }

      return BaseService.sendSuccessResponse({
        message: "Onboarding completed successfully",
      });
    } catch (err) {
      console.log(err);
      return BaseService.sendFailedResponse({
        error: "Something went wrong. Please try again later.",
      });
    }
  }
  async updateUserProfile(req) {
    try {
      const post = req.body || {};
      const userId = req.user.id;

      // Whitelist: previously the whole body was written to the user, which
      // let any client change userType, isVerifiedCoach, adminRole, etc.
      const allowed = [
        "firstName",
        "lastName",
        "gender",
        "age",
        "focusArea",
        "fitnessLevel",
        "location",
        "yearsOfExperience",
        "reminders",
        // weight/height were missing from the whitelist, so editing them in
        // the profile silently did nothing (tester: "BMI weight still shows same")
        "weight",
        "height",
        "phoneNumber",
        "pushNotificationsEnabled",
      ];
      const update = {};
      for (const key of allowed) {
        if (post[key] !== undefined) update[key] = post[key];
      }

      // Coaches can edit their specialties at any time (#1)
      if (post.specialty !== undefined && req.user.userType === "coach") {
        const list = (Array.isArray(post.specialty) ? post.specialty : [post.specialty])
          .map((s) => String(s).trim())
          .filter(Boolean);
        update.specialty = [...new Set(list)];
      }

      const updatedUser = await UserModel.findByIdAndUpdate(userId, update, {
        new: true,
        runValidators: true,
      }).select("-password -otp -emailToken -twoFactorOtp");

      return BaseService.sendSuccessResponse({
        message: "User profile updated successfully",
        data: updatedUser,
      });
    } catch (err) {
      console.error(err);
      return BaseService.sendFailedResponse({
        error: "Something went wrong. Please try again later.",
      });
    }
  }
  async profileImageUpload(req) {
    try {
      let post = req.body;

      if (empty(post) || empty(post.image) || empty(post.image.imageUrl)) {
        return BaseService.sendFailedResponse({
          error: "Please provide your profile image",
        });
      }

      const userExists = await UserModel.findById(req.user.id);
      if (empty(userExists)) {
        return BaseService.sendFailedResponse({
          error: "User does not exist. Please register!",
        });
      }

      if (!empty(userExists.image) && !empty(userExists.image.publicId)) {
        await deleteImage(userExists.image.publicId);
      }

      userExists.image = post.image;
      await userExists.save();

      return BaseService.sendSuccessResponse({
        message: "Profile image uploaded successfully",
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async getDailyNugget(req) {
    try {
      const userId = req.user.id;
      const today = new Date().toISOString().split("T")[0];
      const nuggets = await NuggetModel.find();

      // Simple hash function based on date string
      let hash = 0;
      for (let i = 0; i < today.length; i++) {
        hash = today.charCodeAt(i) + ((hash << 5) - hash);
      }

      const index = Math.abs(hash) % nuggets.length;

      const nugget = nuggets[index];
      const hasLiked = nugget.likedBy.includes(userId);

      return BaseService.sendSuccessResponse({
        message: { nugget, hasLiked },
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async likeUnLikeNugget(req) {
    try {
      const userId = req.user.id;
      const nuggetId = req.params.id;
      const nugget = await NuggetModel.findById(nuggetId);

      if (empty(nugget)) {
        return BaseService.sendFailedResponse({
          error: "Nugget not found",
        });
      }
      const hasLiked = nugget.likedBy.includes(userId);
      let likeNugget = false;
      if (hasLiked) {
        likeNugget = false;
        nugget.likedBy = nugget.likedBy.filter(
          (id) => id.toString() !== userId
        );
        nugget.likes -= 1;
      } else {
        likeNugget = true;
        nugget.likedBy.push(userId);
        nugget.likes += 1;
      }
      await nugget.save();

      return BaseService.sendSuccessResponse({
        message: `${likeNugget ? "Liked" : "Unliked"} nugget successfully`,
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async createNugget(req) {
    try {
      const post = req.body;
      const validateRule = {
        title: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        string: ":attribute must be a string",
      };
      const validateResult = validateData(post, validateRule, validateMessage);
      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const nugget = new NuggetModel({ title: post.title });
      await nugget.save();

      return BaseService.sendSuccessResponse({
        message: "nugget create successfully",
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async editNugget(req) {
    try {
      const nuggetId = req.params.id;
      const nugget = await NuggetModel.findById(nuggetId);

      const post = req.body;
      const validateRule = {
        title: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        string: ":attribute must be a string",
      };
      const validateResult = validateData(post, validateRule, validateMessage);
      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      if (empty(nugget)) {
        return BaseService.sendFailedResponse({
          error: "Nugget not found",
        });
      }
      nugget.title = post.title || nugget.title;
      await nugget.save();

      return BaseService.sendSuccessResponse({
        message: "nugget updated successfully",
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async increaseNuggetDownloadCount(req) {
    try {
      const userId = req.user.id;
      const nuggetId = req.params.id;
      const nugget = await NuggetModel.findById(nuggetId);

      if (empty(nugget)) {
        return BaseService.sendFailedResponse({
          error: "Nugget not found",
        });
      }

      if (nugget.downloads === undefined) {
        nugget.downloads = 0;
      }
      if (!nugget.downloadedBy.includes(userId)) {
        nugget.downloads += 1;
        nugget.downloadedBy.push(userId);
        await nugget.save();
      }

      return BaseService.sendSuccessResponse({
        message: "nugget successfully downloaded",
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async increaseNuggetShareCount(req) {
    try {
      const userId = req.user.id;
      const nuggetId = req.params.id;
      const nugget = await NuggetModel.findById(nuggetId);

      if (empty(nugget)) {
        return BaseService.sendFailedResponse({
          error: "Nugget not found",
        });
      }

      if (nugget.shares === undefined) {
        nugget.shares = 0;
      }
      if (!nugget.sharedBy.includes(userId)) {
        nugget.shares += 1;
        nugget.sharedBy.push(userId);
        await nugget.save();
      }

      return BaseService.sendSuccessResponse({
        message: "nugget shared successfully",
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  calculateBMI(weight, height) {
    if (weight <= 0 || height <= 0) {
      return null; // Invalid input
    }
    const heightInMeters = height / 100; // Convert height from cm to meters
    const bmi = weight / (heightInMeters * heightInMeters);
    return parseFloat(bmi.toFixed(2)); // Return BMI rounded to two decimal places

    //     | BMI Range   | Category          |
    // | ----------- | ----------------- |
    // | < 18.5      | Underweight       |
    // | 18.5 – 24.9 | Normal weight     |
    // | 25.0 – 29.9 | Overweight        |
    // | 30.0 – 34.9 | Obese (Class I)   |
    // | 35.0 – 39.9 | Obese (Class II)  |
    // | ≥ 40.0      | Obese (Class III) |
  }
  async getWeightImprovementTips(req) {
    const userId = req.query.userId || req.user.id;
    const user = await UserModel.findById(userId);
    if (empty(user) || empty(user.weight) || empty(user.height)) {
      return BaseService.sendFailedResponse({ error: "User not found" });
    }

    const weight = user.weight.value;
    const height = user.height.value;

    if (empty(weight) || empty(height)) {
      return BaseService.sendSuccessResponse({
        message: [],
      });
    }
    const weightTips = getWeightImprovementTipsByWeight(weight, height);
    return BaseService.sendSuccessResponse({ message: weightTips });
  }
  async getUserWeightLoss(req) {
    const userId = req.query.userId || req.user.id;
    const user = await UserModel.findById(userId);
    if (!user) {
      return BaseService.sendFailedResponse({ error: "User not found" });
    }

    let weightLossDiff = user.weightLoss || 0;

    return BaseService.sendSuccessResponse({ message: weightLossDiff });
  }
  async adminDashboardStat() {
    // Kept for the old /users/dashboard-stat route; now computed accurately
    // (verified coaches = approved application AND isVerifiedCoach) — #28
    const AdminService = require("./admin.service");
    const result = await new AdminService().dashboardStats();
    return result;
  }
  async applyCoachVerificationBadge(req) {
    try {
      const userId = req.user.id;
      const post = req.body;
      const validateRule = {
        governmentIssuedId: "object|required",
        "governmentIssuedId.imageUrl": "string|required",
        "governmentIssuedId.publicId": "string|required",
        coachCertificate: "object|required",
        "coachCertificate.imageUrl": "string|required",
        "coachCertificate.publicId": "string|required",
      };
      const validateMessage = {
        required: ":attribute is required",
        string: ":attribute must be a string",
      };
      const validateResult = validateData(post, validateRule, validateMessage);
      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      if (user.userType !== "coach") {
        return BaseService.sendFailedResponse({
          error: "Unauthorized access. Only coach can access.",
        });
      }

      const existing = await VerificationApplicationModel.findOne({ userId }).sort({ updatedAt: -1 });

      if (existing?.status === "pending") {
        return BaseService.sendFailedResponse({
          error: "Your verification request is already being reviewed.",
        }, 409);
      }
      if (existing?.status === "approved") {
        return BaseService.sendFailedResponse({ error: "You are already verified." }, 409);
      }

      const now = new Date();
      if (existing) {
        // Rejected or revoked coaches can apply again with new documents.
        existing.status = "pending";
        existing.governmentIssuedId = post.governmentIssuedId;
        existing.coachCertificate = post.coachCertificate;
        existing.submittedAt = now;
        existing.reviewedAt = undefined;
        existing.reviewedBy = undefined;
        existing.submissionCount = (existing.submissionCount || 1) + 1;
        existing.history = existing.history || [];
        existing.history.push({ action: "resubmitted", status: "pending", by: userId, at: now });
        await existing.save();
      } else {
        // Upsert so a double-tap can't create two requests for one coach.
        await VerificationApplicationModel.findOneAndUpdate(
          { userId },
          {
            $setOnInsert: {
              status: "pending",
              governmentIssuedId: post.governmentIssuedId,
              coachCertificate: post.coachCertificate,
              submittedAt: now,
              userId: userId,
              submissionCount: 1,
              history: [{ action: "submitted", status: "pending", by: userId, at: now }],
            },
          },
          { upsert: true, new: true }
        );
      }
      await UserModel.updateOne({ _id: userId }, { $set: { isVerifiedCoach: false } });

      return BaseService.sendSuccessResponse({
        message: "Coach verification application submitted successfully",
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async logUserWeight(req) {
    try {
      const userId = req.user.id;

      const { value, unit } = req.body;

      const validateRule = {
        value: "numeric|required|min:1",
        unit: "string|in:kg,lbs",
      };

      const validateResult = validateData(req.body, validateRule, {
        required: ":attribute is required.",
        "in.unit": "Weight unit must be either 'kg' or 'lbs'.",
      });

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found." });
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // 🔒 Prevent duplicate same-day weight logging
      const alreadyLoggedToday = user.weights?.some((w) => {
        const loggedDate = new Date(w.recordedAt);
        loggedDate.setHours(0, 0, 0, 0);
        return loggedDate.getTime() === today.getTime();
      });

      // if (alreadyLoggedToday) {
      //   return BaseService.sendFailedResponse({
      //     error: "You have already logged your weight today.",
      //   });
      // }

      const oldWeight = user.weight?.value ? Number(user.weight.value) : null;
      const oldUnit = user.weight?.unit || "kg";

      // Convert old weight to new unit if different (optional, assuming kg and lbs conversion)
      let oldWeightInNewUnit = oldWeight;
      if (oldWeight !== null && oldUnit !== unit) {
        if (unit === "kg" && oldUnit === "lbs") {
          oldWeightInNewUnit = oldWeight / 2.20462;
        } else if (unit === "lbs" && oldUnit === "kg") {
          oldWeightInNewUnit = oldWeight * 2.20462;
        }
      }

      const newWeightValue = Number(value);

      // Calculate weight loss
      let weightLossDiff = 0;
      if (oldWeightInNewUnit !== null && oldWeightInNewUnit > newWeightValue) {
        weightLossDiff = oldWeightInNewUnit - newWeightValue;
      }

      // Update user's weightLoss field (accumulate)
      user.weightLoss = (user.weightLoss || 0) + weightLossDiff;

      // Update user's weight
      user.weight = {
        value: newWeightValue,
        unit: unit || "kg",
      };

      if (!Array.isArray(user.weights)) {
        user.weights = [];
      }

      if (user.weights.length >= 31) {
        user.weights.shift();
      }

      user.weights.push({
        value: newWeightValue,
        unit: unit || "kg",
        recordedAt: new Date(),
      });

      await user.save();

      // Prepare notification message
      let notificationTitle = "Weight Update";
      let notificationDescription;

      if (oldWeightInNewUnit === null) {
        notificationDescription = `Your weight of ${value} ${unit} has been recorded.`;
      } else {
        const diff = newWeightValue - oldWeightInNewUnit;
        if (diff > 0) {
          notificationDescription = `You have gained ${diff.toFixed(
            2
          )} ${unit}. Keep tracking your progress!`;
        } else if (diff < 0) {
          notificationDescription = `Great job! You have lost ${Math.abs(
            diff
          ).toFixed(2)} ${unit}. Keep it up!`;
        } else {
          notificationDescription = `Your weight remains the same at ${value} ${unit}. Keep maintaining it!`;
        }
      }

      // Create notification for the user
      await NotificationModel.create({
        userId,
        title: notificationTitle,
        body: notificationDescription,
        time: new Date(),
        type: "weight",
      });

      if (user.deviceToken) {
        sendPushNotification({
          deviceToken: user.deviceToken,
          title: notificationTitle,
          body: notificationDescription,
        });
      }

      return BaseService.sendSuccessResponse({
        message: "Weight updated successfully",
      });
    } catch (err) {
      console.error(err);
      return BaseService.sendFailedResponse("Internal server error");
    }
  }
  async logUserHeight(req) {
    try {
      const userId = req.user.id;

      const { value, unit } = req.body;

      const validateRule = {
        value: "numeric|required|min:1",
        unit: "string|in:cm,ft",
      };

      const validateResult = validateData(req.body, validateRule, {
        required: ":attribute is required.",
        "in.unit": "Height unit must be either 'cm' or 'ft'.",
      });

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found." });
      }

      user.height = {
        value: Number(value),
        unit: unit || "cm",
      };

      await user.save();

      return BaseService.sendSuccessResponse({
        message: "Height updated successfully",
        data: user.height,
      });
    } catch (err) {
      console.error(err);
      return BaseService.sendFailedResponse("Internal server error");
    }
  }
  async getCoachApplications(req) {
    // status: pending | approved | rejected | revoked | (empty = all)
    // Approved coaches are no longer mixed with pending requests (#24):
    // the admin UI should call this with ?status=pending for the
    // Verification Requests page and ?status=approved for Approved Coaches.
    try {
      const { status } = req.query;
      const CoachAdminService = require("./coach-admin.service");
      const latestIds = await new CoachAdminService().latestRequestIds();
      const filter = {
        _id: { $in: latestIds },
        ...(status && status !== "all" ? { status } : {}),
      };

      const [coaches, counts] = await Promise.all([
        VerificationApplicationModel.find(filter)
          .sort({ submittedAt: -1 })
          .populate("userId", "-password -otp -otpExpiresAt -emailToken"),
        VerificationApplicationModel.aggregate([
          { $match: { _id: { $in: latestIds } } },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
      ]);

      const countMap = counts.reduce((acc, c) => ({ ...acc, [c._id]: c.count }), {});

      return BaseService.sendSuccessResponse({
        data: coaches.filter((c) => c.userId),
        counts: {
          pending: countMap.pending || 0,
          approved: countMap.approved || 0,
          rejected: countMap.rejected || 0,
          revoked: countMap.revoked || 0,
        },
      });
    } catch (error) {
      console.error(error);
      return BaseService.sendFailedResponse({
        error: "Failed to fetch coach applications",
      });
    }
  }
  // Legacy routes (/users/coach-verification-approve|reject/:userId).
  // Same rules as /admin/coach-verifications/:id/approve|reject.
  async approveCoach(req, res) {
    const CoachAdminService = require("./coach-admin.service");
    return new CoachAdminService().changeByUserId(req, "approve");
  }
  async rejectCoach(req, res) {
    const CoachAdminService = require("./coach-admin.service");
    const reason =
      (typeof req.body?.reason === "string" && req.body.reason.trim()) ||
      "Your documents did not meet our verification requirements";
    return new CoachAdminService().changeByUserId({ ...req, body: { ...(req.body || {}), reason } }, "reject");
  }
  // async changePassword(req) {
  //   try {
  //     const userId = req.user.id;
  //     const { oldPassword, newPassword } = req.body;

  //     // Validate input
  //     if (!oldPassword || !newPassword) {
  //       return BaseService.sendFailedResponse({
  //         error: "All fields are required.",
  //       });
  //     }

  //     if (newPassword !== confirmPassword) {
  //       return BaseService.sendFailedResponse({
  //         error: "New password and confirmation do not match.",
  //       });
  //     }

  //     const user = await UserModel.findById(userId);

  //     if (!user) {
  //       return BaseService.sendFailedResponse({ error: "User not found." });
  //     }

  //     if (!user.password) {
  //       return BaseService.sendFailedResponse({
  //         error: "No password set for this user.",
  //       });
  //     }

  //     const isMatch = await bcrypt.compare(oldPassword, user.password);
  //     if (!isMatch) {
  //       return BaseService.sendFailedResponse({
  //         error: "Old password is incorrect.",
  //       });
  //     }

  //     user.password = newPassword;

  //     await user.save();

  //     return BaseService.sendSuccessResponse({
  //       message: "Password changed successfully.",
  //     });
  //   } catch (error) {
  //     console.log(error, "the admin error");
  //     return BaseService.sendFailedResponse({ error });
  //   }
  // }
  async getAllVerifiedCoach(req) {
    try {
      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 10;
      const skip = (page - 1) * limit;

      // Only coaches whose request is approved AND whose badge is still on.
      const approvedIds = await VerificationApplicationModel.distinct("userId", {
        status: "approved",
      });
      const filter = { _id: { $in: approvedIds }, userType: "coach", isVerifiedCoach: true };
      const [coaches, total] = await Promise.all([
        UserModel.find(filter)
          .select("-password -otp -otpExpiresAt -emailToken -otpPhoneNumber -twoFactorOtp -twoFactorOtpExpiresAt")
          .sort({ firstName: 1, lastName: 1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        UserModel.countDocuments(filter),
      ]);

      return BaseService.sendSuccessResponse({
        message: "Verified coaches retrieved successfully",
        data: coaches,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      });
    } catch (error) {
      console.error("Error fetching verified coaches:", error);

      return BaseService.sendFailedResponse({
        error: error.message,
      });
    }
  }

  async getCoachBySpecialty(req) {
    try {
      const { specialty } = req.query;
      const specialties = specialty;

      const query = {
        userType: "coach",
      };

      if (specialties) {
        query.specialty = {
          $in: Array.isArray(specialties) ? specialties : [specialties],
        };
      }
      const coaches = await UserModel.find(query);

      return BaseService.sendSuccessResponse({
        message: coaches,
      });
    } catch (error) {
      console.log(error, "the admin error");
      return BaseService.sendFailedResponse({ error });
    }
  }
  async createSubscriptionFromMetadata({
    userId,
    coachId,
    planId,
    categoryDuration, // new param to specify which category (monthly/yearly) the subscription is for
    reference,
    isGift,
    recipientEmail,
  }) {
    const user = await UserModel.findById(userId);
    if (!user) BaseService.sendFailedResponse({ error: "User not found" });

    const coach = await UserModel.findOne({ _id: coachId, userType: "coach" });
    if (!coach) BaseService.sendFailedResponse({ error: "Coach not found" });

    const plan = await PlanModel.findById(planId);
    if (!plan) BaseService.sendFailedResponse({ error: "Plan not found" });

    // Find the category object matching the requested duration
    const category = plan.categories.find(
      (cat) => cat.duration === categoryDuration
    );
    if (!category)
      BaseService.sendFailedResponse({
        error: `Plan category '${categoryDuration}' not found`,
      });

    if (isGift) {
      if (!recipientEmail)
        BaseService.sendFailedResponse({
          error: "Recipient email is required",
        });

      const couponCode =
        "MutaG-" + Math.random().toString(36).substr(2, 8).toUpperCase();

      await CouponModel.create({
        code: couponCode,
        coachId,
        planId,
        giftedByUserId: userId,
        recipientEmail,
        used: false,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        amount: category.price || 0
      });

      await sendEmail({
        from: "Muta App <no-reply@fitnessapp.com>",
        subject: `You've received a gift subscription!`,
        to: recipientEmail,
        html: `<p>You have received a ${category.duration} premium subscription from ${user.firstName}. Your coupon code is <b>${couponCode}</b>.</p>`,
      });

      return BaseService.sendSuccessResponse({ message: "Gift coupon sent" });
    }

    // Direct subscription
    let expiryDate = new Date();
    if (category.duration === "monthly") {
      expiryDate.setMonth(expiryDate.getMonth() + 1);
    } else if (["yearly", "annually"].includes(category.duration)) {
      expiryDate.setFullYear(expiryDate.getFullYear() + 1);
    }

    await SubscriptionModel.create({
      planId: plan._id,
      categoryId: category._id, // store which category this subscription is for
      reference,
      status: "active",
      startDate: new Date(),
      expiryDate,
      user: user._id,
      paystackSubscriptionId: plan.paystackSubscriptionId,
      features: category.features,
    });

    await sendEmail({
      from: "Muta App <no-reply@fitnessapp.com>",
      subject: `Subscription successful!`,
      to: user.email,
      html: `<p>You have successfully subscribed to a ${category.duration} premium plan with coach ${coach.firstName}.</p>`,
    });

    return BaseService.sendSuccessResponse({ message: "Subscription created" });
  }
  // async subscribeUserToPlan(req) {
  //   try {
  //     const userId = req.user.id;

  //     const validateRule = {
  //       planId: "string|required",
  //       categoryDuration: "string|required|in:monthly,yearly",
  //       paystackPlanCode: "string|required",
  //     };

  //     const validateMessage = {
  //       required: ":attribute is required",
  //       "in.categoryDuration":
  //         "categoryDuration must be one of 'monthly', 'yearly'",
  //     };

  //     const validateResult = validateData(
  //       req.body,
  //       validateRule,
  //       validateMessage
  //     );
  //     if (!validateResult.success) {
  //       return BaseService.sendFailedResponse({ error: validateResult.data });
  //     }

  //     const { planId, categoryDuration, paystackPlanCode } = req.body;

  //     const user = await UserModel.findById(userId);
  //     if (!user)
  //       return BaseService.sendFailedResponse({ error: "User not found" });

  //     const existingSub = await SubscriptionModel.findOne({
  //       user: userId,
  //       status: "active",
  //     });

  //     const plan = await PlanModel.findById(planId);
  //     if (!plan) {
  //       return BaseService.sendFailedResponse({ error: "Plan not found" });
  //     }

  //     const category = plan.categories.find(
  //       (cat) => cat.duration === categoryDuration
  //     );
  //     if (!category) {
  //       return BaseService.sendFailedResponse({
  //         error: `Plan category '${categoryDuration}' not found`,
  //       });
  //     }

  //     if (
  //       existingSub &&
  //       existingSub.planId.toString() === planId.toString() &&
  //       existingSub.categoryId.toString() === category._id.toString()
  //     ) {
  //       return BaseService.sendSuccessResponse({
  //         message: "Already subscribed",
  //         subscription: existingSub,
  //       });
  //     }

  //     // Assuming createPaystackSubscription throws on error
  //     const paystackSub = await createPaystackSubscription(
  //       user.email,
  //       paystackPlanCode
  //     );
  //     if (paystackSub.success === false) {
  //       return BaseService.sendFailedResponse({
  //         error: "Something went wrong creating a subscription with Paystack",
  //       });
  //     }

  //     let expiryDate = new Date();
  //     if (category.duration === "monthly") {
  //       expiryDate.setMonth(expiryDate.getMonth() + 1);
  //     } else if (category.duration === "yearly") {
  //       expiryDate.setFullYear(expiryDate.getFullYear() + 1);
  //     }

  //     const newSub = await SubscriptionModel.create({
  //       user: userId,
  //       planId: planId,
  //       categoryId: category._id,
  //       reference: paystackSub.subscription_code,
  //       status: "active",
  //       startDate: new Date(),
  //       // expiryDate,
  //       paystackSubscriptionId: category.paystackSubscriptionId,
  //       lastPaymentAt: new Date(),
  //       // nextPaymentDate:
  //       // currentPeriodEnd
  //     });

  //     return BaseService.sendSuccessResponse({
  //       message: "Subscription created",
  //       subscription: newSub,
  //     });
  //   } catch (error) {
  //     return BaseService.sendFailedResponse({ error: error.message });
  //   }
  // }

  async createPaystackSubscription(userEmail, planPaystackCode) {
    try {
      const response = await axios.post(
        "https://api.paystack.co/subscription",
        {
          customer: userEmail,
          plan: planPaystackCode, // Paystack plan code created in Paystack dashboard
        },
        {
          headers: {
            Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            "Content-Type": "application/json",
          },
        }
      );

      return BaseService.sendsuccessResponse({ message: response.data.data });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to create Paystack subscription",
      });
    }
  }

  async cancelPaystackSubscription(subscriptionCode) {
    const response = await axios.post(
      `https://api.paystack.co/subscription/disable`,
      {
        code: subscriptionCode,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );
    return response.data;
  }

  async upgradeOrDowngradeSubscription(userId, newPlanId, newPaystackPlanCode) {
    const existingSub = await SubscriptionModel.findOne({
      user: userId,
      status: "active",
    });

    // If user has active subscription and it's different from new plan
    if (existingSub && existingSub.plan.toString() !== newPlanId.toString()) {
      // Cancel old subscription in Paystack
      await cancelPaystackSubscription(existingSub.reference);

      // Mark old subscription as expired
      existingSub.status = "expired";
      existingSub.expiryDate = new Date();
      await existingSub.save();
    }

    // Create new subscription
    const newSub = await subscribeUserToPlan(
      userId,
      newPlanId,
      newPaystackPlanCode
    );
    return newSub;
  }

  async getCurrentSubscription(req) {
    try {
      const userId = req.user.id;

      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      const filter = { user: userId, ...activeAccessFilter() };

      let subscription = await SubscriptionModel.findOne(filter)
        .sort({ createdAt: -1 })
        .populate("planId")
        .populate("coachId", "firstName lastName email image specialty isVerifiedCoach")
        .populate("coaches.coach", "firstName lastName email image specialty isVerifiedCoach");

      if (!subscription) {
        return BaseService.sendSuccessResponse({
          message: "No active subscription",
          subscription: null,
        });
      }

      // Sync renewal info from Paystack (paid subscriptions only)
      if (!subscription.isGift && user.customerCode) {
        try {
          const paystackCustomer = await paystackAxios.get(`/customer/${user.customerCode}`);
          const list = paystackCustomer.data?.data?.subscriptions || [];
          const fetched = await Promise.all(
            list.map(async (sub) => {
              try {
                const res = await paystackAxios.get(`/subscription/${sub.subscription_code}`);
                return res.data.data;
              } catch (err) {
                return null;
              }
            })
          );
          const matched = fetched
            .filter(Boolean)
            .find((sub) => sub.plan?.plan_code === subscription.paystackSubscriptionId);

          if (matched) {
            subscription.subscriptionCode = matched.subscription_code;
            subscription.paystackEmailToken = matched.email_token;
            if (matched.next_payment_date) {
              subscription.nextPaymentDate = matched.next_payment_date;
            }
            // Paystack statuses: active | non-renewing | attention | completed | cancelled.
            // Only our own enum values may be saved (saving "non-renewing"
            // used to throw a validation error and break this endpoint).
            if (["non-renewing", "cancelled", "completed"].includes(matched.status)) {
              subscription.cancelAtPeriodEnd = true;
            }
            await subscription.save();
          }
        } catch (error) {
          if (error.response?.status !== 404) {
            console.log("Error from paystack customer check", error.response?.data || error.message);
          }
        }
      }

      const plan = subscription.planId;
      const category = plan?.categories?.find(
        (cat) => cat._id.toString() === subscription.categoryId?.toString()
      );

      const result = subscription.toObject();
      result.categoryId = category || null;
      result.planId = plan?._id ? plan : result.planId;
      result.user = String(result.user);
      result.accessUntil = subscription.currentPeriodEnd || subscription.nextPaymentDate || null;
      result.autoRenew = !subscription.isGift && !subscription.cancelAtPeriodEnd;
      // Backwards compatible `status` for the app: "cancelled" while access remains
      result.displayStatus = subscription.cancelAtPeriodEnd ? "cancelled" : "active";
      result.myCoaches = UserService.collectCoaches(subscription);

      const scheduled = await SubscriptionModel.findOne({ user: userId, status: "scheduled" })
        .sort({ startDate: 1 })
        .lean();
      result.scheduledGift = scheduled
        ? { startDate: scheduled.startDate, endDate: scheduled.currentPeriodEnd }
        : null;

      return BaseService.sendSuccessResponse({
        message: "Subscription state retrieved successfully",
        subscription: result,
      });
    } catch (error) {
      console.log("Error in:", error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }

  /** Unique list of coaches on a subscription (primary first). */
  static collectCoaches(subscription) {
    const list = [];
    const seen = new Set();
    const push = (coach, addedAt) => {
      if (!coach) return;
      const id = String(coach._id || coach);
      if (seen.has(id)) return;
      seen.add(id);
      list.push(typeof coach === "object" && coach._id ? { ...(coach.toObject ? coach.toObject() : coach), addedAt } : { _id: id, addedAt });
    };
    push(subscription.coachId, subscription.startDate);
    (subscription.coaches || []).forEach((c) => push(c.coach, c.addedAt));
    return list;
  }
  /**
   * Redeem a gift (#12, #13).
   * Who activates? The RECIPIENT. The sender pays, a coupon code is emailed/
   * texted to the recipient, and the recipient redeems it in the app.
   *
   * Recipient already Premium (#13): instead of refusing, pass
   * `confirmQueue: true` and the gift is
   *   - added on top of a gifted subscription (end date extended), or
   *   - scheduled to start when a paid subscription ends (auto-renew is
   *     turned off so the user is not charged while the gift runs).
   * Without confirmQueue the API answers with code ACTIVE_SUBSCRIPTION_EXISTS
   * and the dates, so the app can ask the user to confirm.
   * coachId is optional — Premium users can pick/add coaches afterwards.
   */
  async redeemCoupon(req) {
    try {
      const { couponCode, coachId, confirmQueue } = req.body;
      const userId = req.user.id;

      if (!couponCode) {
        return BaseService.sendFailedResponse({ error: "CouponCode is required" });
      }

      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      const coupon = await CouponModel.findOne({
        code: String(couponCode).trim().toUpperCase(),
      });
      if (!coupon) {
        return BaseService.sendFailedResponse({ error: "Coupon not found" });
      }
      if (coupon.used) {
        return BaseService.sendFailedResponse({ error: "Coupon has already been used" });
      }
      if (Date.now() > coupon.expiresAt.getTime()) {
        return BaseService.sendFailedResponse({ error: "Coupon has expired" });
      }

      const normalizePhone = (phone) => phone?.replace(/\D/g, "").slice(-10);
      const emailMatches =
        coupon.recipientEmail &&
        coupon.recipientEmail.toLowerCase() === user.email?.toLowerCase();
      const phoneMatches =
        coupon.phoneNumber && user.phoneNumber
          ? normalizePhone(coupon.phoneNumber) === normalizePhone(user.phoneNumber)
          : false;
      const idMatches = coupon.recipientUserId && String(coupon.recipientUserId) === String(userId);

      if (!emailMatches && !phoneMatches && !idMatches) {
        return BaseService.sendFailedResponse({ error: "Coupon not valid for this user" });
      }
      if (String(coupon.giftedByUserId) === String(userId)) {
        return BaseService.sendFailedResponse({ error: "You cannot redeem a gift you sent" });
      }

      const plan = await PlanModel.findOne({
        "categories.paystackSubscriptionId": coupon.planId,
      });
      if (!plan) {
        return BaseService.sendFailedResponse({ error: "Associated plan not found" });
      }
      const category = plan.categories.find(
        (cat) => cat.paystackSubscriptionId === coupon.planId
      );
      if (!category) {
        return BaseService.sendFailedResponse({ error: "Plan category not found" });
      }

      let coach = null;
      if (coachId) {
        coach = await UserModel.findOne({ _id: coachId, userType: "coach" });
        if (!coach) return BaseService.sendFailedResponse({ error: "Coach not found" });
      }

      const addDuration = (date) => {
        const d = new Date(date);
        if (category.duration === "monthly") d.setMonth(d.getMonth() + 1);
        else d.setFullYear(d.getFullYear() + 1);
        return d;
      };

      const now = new Date();
      const existingSub = await SubscriptionModel.findOne({
        user: userId,
        status: "active",
        $or: [{ currentPeriodEnd: { $gt: now } }, { currentPeriodEnd: { $exists: false } }],
      }).sort({ createdAt: -1 });

      let subscription;
      let outcome;

      if (existingSub) {
        const currentEnd = existingSub.currentPeriodEnd || existingSub.nextPaymentDate || now;

        if (!confirmQueue) {
          return BaseService.sendFailedResponse({
            error: existingSub.isGift
              ? `You already have Premium until ${new Date(currentEnd).toDateString()}. Redeeming this gift will extend it by one ${category.duration === "monthly" ? "month" : "year"}.`
              : `You already have an active Premium subscription. This gift will start on ${new Date(currentEnd).toDateString()} when your current period ends, and auto-renewal will be turned off so you are not charged while the gift is running.`,
            code: "ACTIVE_SUBSCRIPTION_EXISTS",
            currentPeriodEnd: currentEnd,
            giftStartsAt: currentEnd,
            giftEndsAt: addDuration(currentEnd),
            willExtend: !!existingSub.isGift,
          });
        }

        if (existingSub.isGift) {
          existingSub.currentPeriodEnd = addDuration(currentEnd);
          if (coach) UserService.attachCoach(existingSub, coach._id);
          await existingSub.save();
          subscription = existingSub;
          outcome = "extended";
        } else {
          // turn off auto-renew of the paid plan so the gift takes over
          try {
            if (existingSub.subscriptionCode && existingSub.paystackEmailToken) {
              await paystackAxios.post("/subscription/disable", {
                code: existingSub.subscriptionCode,
                token: existingSub.paystackEmailToken,
              });
            }
          } catch (err) {
            console.log("Disable before gift failed:", err.response?.data?.message || err.message);
          }
          existingSub.cancelAtPeriodEnd = true;
          await existingSub.save();

          subscription = await SubscriptionModel.create({
            user: userId,
            planId: plan._id,
            categoryId: category._id,
            status: "scheduled",
            startDate: currentEnd,
            currentPeriodEnd: addDuration(currentEnd),
            paystackSubscriptionId: coupon.planId,
            coachId: coach?._id || existingSub.coachId,
            coaches: existingSub.coaches,
            isGift: true,
            giftCouponId: coupon._id,
            amount: category.price || 0,
          });
          outcome = "scheduled";
        }
      } else {
        subscription = await SubscriptionModel.create({
          user: userId,
          planId: plan._id,
          categoryId: category._id,
          status: "active",
          startDate: now,
          // Bug fixed: this used to be the coupon's redemption deadline
          currentPeriodEnd: addDuration(now),
          paystackSubscriptionId: coupon.planId,
          coachId: coach?._id,
          coaches: coach ? [{ coach: coach._id }] : [],
          isGift: true,
          giftCouponId: coupon._id,
          amount: category.price || 0,
        });
        outcome = "activated";
      }

      coupon.used = true;
      coupon.usedByUserId = userId;
      coupon.recipientUserId = userId;
      coupon.usedAt = now;
      await coupon.save();

      if (coach) {
        await UserService.ensurePrivateChat(user._id, coach._id);
        notifyUser(coach._id, {
          title: "New client",
          body: `${user.firstName || "A user"} ${user.lastName || ""} joined you through a gifted subscription.`.trim(),
          type: "coach",
        });
      }

      const messages = {
        activated: `Your ${category.duration} Premium gift is now active.`,
        extended: `Your Premium has been extended to ${new Date(subscription.currentPeriodEnd).toDateString()}.`,
        scheduled: `Your gift will start on ${new Date(subscription.startDate).toDateString()}.`,
      };

      notifyUser(userId, { title: "Gift redeemed 🎁", body: messages[outcome], type: "gift" });
      notifyUser(coupon.giftedByUserId, {
        title: "Your gift was redeemed",
        body: `${user.firstName || "Your friend"} has redeemed the Premium gift you sent.`,
        type: "gift",
      });

      return BaseService.sendSuccessResponse({
        message: messages[outcome],
        outcome,
        subscription: {
          id: subscription._id,
          plan: plan.name,
          categoryDuration: category.duration,
          startDate: subscription.startDate,
          expiryDate: subscription.currentPeriodEnd,
          status: subscription.status,
          paystackSubscriptionId: subscription.paystackSubscriptionId,
        },
      });
    } catch (error) {
      console.error("Redeem coupon error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  /** Make sure coachId is on the subscription (primary if none yet). */
  static attachCoach(subscription, coachId) {
    const id = String(coachId);
    if (!subscription.coachId) subscription.coachId = coachId;
    if (!(subscription.coaches || []).some((c) => String(c.coach) === id)) {
      subscription.coaches.push({ coach: coachId });
    }
  }

  static async ensurePrivateChat(userId, coachId) {
    let chat = await ChatRoomModel.findOne({
      type: "private",
      participants: { $all: [userId, coachId] },
    });
    if (!chat) {
      chat = await ChatRoomModel.create({ type: "private", participants: [userId, coachId] });
    }
    return chat;
  }
  async cancelPlan(req) {
    try {
      const userId = req.user.id;
      const reason = req.body?.reason;

      const subscription = await SubscriptionModel.findOne({
        user: userId,
        status: "active",
      }).sort({ createdAt: -1 });

      if (!subscription) {
        return BaseService.sendFailedResponse({
          error: "No active subscription found",
        });
      }

      if (subscription.cancelAtPeriodEnd) {
        return BaseService.sendSuccessResponse({
          message: "Your subscription is already cancelled",
          subscription: {
            status: subscription.status,
            cancelAtPeriodEnd: true,
            accessUntil: subscription.currentPeriodEnd,
          },
        });
      }

      if (!subscription.isGift) {
        const user = await UserModel.findById(userId);
        let code = subscription.subscriptionCode;
        let token = subscription.paystackEmailToken;

        // Resolve code/token from Paystack if they were never synced
        if ((!code || !token) && user?.customerCode) {
          try {
            const customer = await paystackAxios.get(`/customer/${user.customerCode}`);
            const subs = customer.data?.data?.subscriptions || [];
            const match =
              subs.find(
                (s) =>
                  s.status === "active" &&
                  (s.plan?.plan_code === subscription.paystackSubscriptionId ||
                    s.subscription_code === code)
              ) || subs.find((s) => s.status === "active");
            if (match) {
              code = match.subscription_code;
              token = match.email_token;
            }
          } catch (err) {
            console.log("Paystack customer lookup failed:", err.response?.data?.message || err.message);
          }
        }

        if (code && !token) {
          try {
            const details = await paystackAxios.get(`/subscription/${code}`);
            token = details.data?.data?.email_token;
          } catch (err) {
            console.log("Paystack subscription lookup failed:", err.response?.data?.message || err.message);
          }
        }

        if (code && token) {
          try {
            await paystackAxios.post("/subscription/disable", { code, token });
          } catch (error) {
            const message = error.response?.data?.message || "";
            // Already disabled on Paystack is fine
            if (!/already|not active|inactive/i.test(message)) {
              console.log(message, "error from paystack");
              return BaseService.sendFailedResponse({
                error: message || "Something went wrong cancelling this subscription",
              });
            }
          }
          subscription.subscriptionCode = code;
          subscription.paystackEmailToken = token;
        } else {
          console.log(`cancelPlan: no Paystack subscription found for user ${userId}; marking cancelled locally`);
        }
      }

      subscription.cancelAtPeriodEnd = true;
      subscription.cancelledAt = new Date();
      subscription.cancelReason = reason;
      await subscription.save();

      notifyUser(userId, {
        title: "Subscription cancelled",
        body: subscription.currentPeriodEnd
          ? `Auto-renewal is off. You keep Premium until ${new Date(subscription.currentPeriodEnd).toDateString()}.`
          : "Auto-renewal is off.",
        type: "subscription",
      });

      return BaseService.sendSuccessResponse({
        message: "Subscription cancelled successfully",
        subscription: {
          status: subscription.status,
          cancelAtPeriodEnd: true,
          accessUntil: subscription.currentPeriodEnd,
        },
      });
    } catch (error) {
      console.error("Cancel plan error:", error);
      return BaseService.sendFailedResponse({ error: "Failed to cancel plan" });
    }
  }
  async createPlan(req, res) {
    try {
      const post = req.body;

      // Basic validation rules for new plan structure
      const validateRule = {
        name: "string|required",
        description: "string|required",
        categories: "array|required",
        isActive: "boolean", // optional
      };

      const validateMessage = {
        required: ":attribute is required",
        "string.name": "Please provide a valid :attribute.",
        "string.description": "Please provide a valid :attribute.",
        "array.categories": ":attribute must be an array",
        "boolean.isActive": ":attribute must be a boolean",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      // Validate each category inside categories array
      for (const [index, category] of post.categories.entries()) {
        if (
          !category.duration ||
          !["monthly", "yearly"].includes(category.duration)
        ) {
          return BaseService.sendFailedResponse({
            error: `categories[${index}].duration must be 'monthly' or 'yearly'`,
          });
        }
        if (
          category.price === undefined ||
          typeof category.price !== "number" ||
          category.price < 0
        ) {
          return BaseService.sendFailedResponse({
            error: `categories[${index}].price must be a non-negative number`,
          });
        }
        if (
          category.features !== undefined &&
          !Array.isArray(category.features)
        ) {
          return BaseService.sendFailedResponse({
            error: `categories[${index}].features must be an array if provided`,
          });
        }
        // Remove _id if sent by client, since it is auto-generated
        if ("_id" in category) {
          delete category._id;
        }
      }

      const { name, description, categories, isActive = true } = post;

      const plan = new PlanModel({
        name,
        description,
        categories,
        isActive,
      });

      await plan.save();

      return BaseService.sendSuccessResponse({ message: plan });
    } catch (error) {
      console.error("Create plan error:", error);
      return BaseService.sendFailedResponse({ error: "Failed to create plan" });
    }
  }
  async getPlans(req, res) {
    try {
      const plans = await PlanModel.find();
      return BaseService.sendSuccessResponse({ message: plans || [] });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: "Failed to get plans" });
    }
  }
  async getPlan(req, res) {
    try {
      if (!req.params.id) {
        return BaseService.sendFailedResponse({ error: "Plan ID is required" });
      }
      const plan = await PlanModel.findById(req.params.id);
      if (!plan)
        return BaseService.sendFailedResponse({ error: "Plan not found" });
      return BaseService.sendSuccessResponse({ message: plan });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: "Failed to get plan" });
    }
  }
  async updatePlan(req, res) {
    try {
      if (!req.params.id) {
        return BaseService.sendFailedResponse({ error: "Plan ID is required" });
      }
      const plan = await PlanModel.findById(req.params.id);

      if (!plan)
        return BaseService.sendFailedResponse({ error: "Plan not found" });

      await PlanModel.findByIdAndUpdate(req.params.id, req.body, { new: true });

      return BaseService.sendSuccessResponse({
        message: "Plan updated successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: "Failed to update plan" });
    }
  }
  async deletePlan(req, res) {
    try {
      if (!req.params.id) {
        return BaseService.sendFailedResponse({ error: "Plan ID is required" });
      }
      const plan = await PlanModel.findById(req.params.id);

      if (!plan)
        return BaseService.sendFailedResponse({ error: "Plan not found" });

      await PlanModel.findByIdAndDelete(req.params.id);

      return BaseService.sendSuccessResponse({
        message: "Plan deleted successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: "Failed to delete plan" });
    }
  }
  async logSleep(req) {
    try {
      const { hours } = req.body;
      const userId = req.user.id;

      if (typeof hours !== "number" || hours < 0 || hours > 24) {
        return BaseService.sendFailedResponse({ error: "Invalid hours" });
      }

      // Calculate last night (previous day at midnight)
      const now = new Date();
      const lastNight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 1
      );

      // Upsert (insert if not exists, update if it does)
      const entry = await SleepEntryModel.findOneAndUpdate(
        { userId, date: lastNight },
        { hours },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      // Remove entries older than 7 days
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      await SleepEntryModel.deleteMany({ userId, date: { $lt: sevenDaysAgo } });

      return BaseService.sendSuccessResponse({
        message: "Sleep hour logged successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to log sleep hour",
      });
    }
  }
  async logWater(req) {
    try {
      const { litres } = req.body;
      const userId = req.user.id;

      if (typeof litres !== "number" || litres < 0) {
        return BaseService.sendFailedResponse({
          error: "Invalid litres value",
        });
      }

      // Get today's date (at midnight)
      const today = new Date();
      const todayMidnight = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
      );

      // Upsert: update or insert today's water record
      const entry = await WaterEntryModel.findOneAndUpdate(
        { userId, date: todayMidnight },
        { litres },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      return BaseService.sendSuccessResponse({
        message: "Water intake logged successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to log sleep hour",
      });
    }
  }
  async getSleepLog(req) {
    try {
      const userId = req.query.userId || req.user.id;

      const today = new Date();
      const past7 = [];

      // Get last 7 days in order (oldest to newest)
      for (let i = 6; i >= 0; i--) {
        const d = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate() - i
        );
        past7.push(d);
      }

      // Get matching entries from DB
      const entries = await SleepEntryModel.find({
        userId,
        date: {
          $gte: past7[0],
          $lte: past7[6],
        },
      });

      // Map entries by date string
      const sleepMap = {};
      entries.forEach((e) => {
        const key = e.date.toISOString().slice(0, 10); // YYYY-MM-DD
        sleepMap[key] = e.hours;
      });

      const sleepData = past7.map((d) => {
        const key = d.toISOString().slice(0, 10);
        return {
          date: key,
          hours: sleepMap[key] || 0,
        };
      });

      return BaseService.sendSuccessResponse({
        message: sleepData,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to fetch sleep hours",
      });
    }
  }
  async getWaterLog(req) {
    try {
      const userId = req.query.userId || req.user.id;

      const today = new Date();
      const todayMidnight = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
      );

      const entry = await WaterEntryModel.findOne({
        userId,
        date: todayMidnight,
      });

      return BaseService.sendSuccessResponse({
        message: entry,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to fetch water logs",
      });
    }
  }
  async getNotifications(req) {
    try {
      const userId = req.user.id;
      const isRead = req.query.isRead;

      const filter = {
        userId,
        ...(isRead && { isRead }),
      };

      const notifications = await NotificationModel.find(filter).sort({
        createdAt: -1,
      });

      const formattedNotifications = notifications.map((notif) => ({
        // id: notif._id,
        // title: notif.title,
        // body: notif.body,
        time: formatNotificationTime(notif.createdAt),
        ...notif._doc,
      }));

      return BaseService.sendSuccessResponse({
        message: formattedNotifications,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to fetch sleep hours",
      });
    }
  }
  async getUnreadNotificationsCount(req) {
    try {
      const userId = req.user.id;

      const notifications = await NotificationModel.find({
        userId,
        isRead: false,
      }).countDocuments();

      return BaseService.sendSuccessResponse({
        message: notifications,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to fetch sleep hours",
      });
    }
  }
  async broadcastNotification(req) {
    try {
      const { title, body, notificationType } = req.body;

      if (!title || !body) {
        return BaseService.sendFailedResponse({
          error: "Title and body are required",
        });
      }

      // Find all regular users (not coach or admin)
      const users = await UserModel.find({
        userType: { $nin: ["coach", "admin"] },
      }).select("_id");

      if (users.length === 0) {
        return res.status(404).json({ message: "No regular users found" });
      }

      // Prepare notification docs for bulk insert
      const notifications = users.map((user) => ({
        userId: user._id,
        title,
        body,
        createdAt: new Date(),
        type: notificationType || "system",
      }));

      await NotificationModel.insertMany(notifications);
      await sendPushNotification({ title, body, topic: "all-users" });

      return BaseService.sendSuccessResponse({
        message: "Notification broadcasted successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to fetch sleep hours",
      });
    }
  }
  async markNotificationAsRead(req) {
    try {
      const { notificationids } = req.body;

      if (!Array.isArray(notificationids)) {
        return BaseService.sendFailedResponse({
          error: "notificationids must be an array of IDs",
        });
      }

      if (notificationids.length < 1) {
        return BaseService.sendFailedResponse({
          error: "notificationids array cannot be empty",
        });
      }

      await NotificationModel.updateMany(
        { _id: { $in: notificationids } },
        { $set: { isRead: true } }
      );

      return BaseService.sendSuccessResponse({
        message: `${
          notificationids.length == 1 ? "Notification" : "Notifications"
        } marked as read successfully`,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to fetch sleep hours",
      });
    }
  }
  async markAllNotificationsAsRead(req) {
    try {
      // Assuming you want to mark all notifications for the logged-in user as read:
      await NotificationModel.updateMany(
        { userId: req.user.id, isRead: false }, // only unread notifications for that user
        { $set: { isRead: true } }
      );

      return BaseService.sendSuccessResponse({
        message: "All notifications marked as read successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to mark notifications as read",
      });
    }
  }

  async deleteNotifications(req) {
    try {
      const { notificationids } = req.body;

      if (!Array.isArray(notificationids)) {
        return BaseService.sendFailedResponse({
          error: "notificationids must be an array of IDs",
        });
      }

      if (notificationids.length < 1) {
        return BaseService.sendFailedResponse({
          error: "notificationids array cannot be empty",
        });
      }

      await NotificationModel.deleteMany({ _id: { $in: notificationids } });

      return BaseService.sendSuccessResponse({
        message: `${
          notificationids.length == 1 ? "Notification" : "Notifications"
        } deleted successfully`,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to fetch sleep hours",
      });
    }
  }
  async deleteAllNotifications(req) {
    try {
      await NotificationModel.deleteMany({});

      return BaseService.sendSuccessResponse({
        message: "Notifications deleted successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to fetch sleep hours",
      });
    }
  }
  async updateDeviceToken(req) {
    try {
      const userId = req.user.id;

      const { deviceToken } = req.body;
      if (!deviceToken) {
        return BaseService.sendFailedResponse({
          error: "Device token is required",
        });
      }
      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }
      user.deviceToken = deviceToken;
      await user.save();
      return BaseService.sendSuccessResponse({
        message: "Device token updated successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to fetch water logs",
      });
    }
  }
  async verifyPhoneNumber(req) {
    try {
      const userId = req.user.id;

      const { phoneNumber } = req.body;
      if (!phoneNumber) {
        return BaseService.sendFailedResponse({
          error: "Phone number is required",
        });
      }
      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      const [otpMessage, otp] = generateOTP();

      // const message = otp;

      const otpResult = await otpSend(phoneNumber, otpMessage);

      if (otpResult.success) {
        const expiresAt = new Date(Date.now() + EXPIRES_AT);

        user.otp = otp;
        user.otpExpiresAt = expiresAt;
        await user.save();

        return BaseService.sendSuccessResponse({
          message: "OTP sent successfully to this number",
        });
      } else {
        return BaseService.sendFailedResponse({
          error: "Failed to send otp to ths number",
        });
      }
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: "Failed to generate otp",
      });
    }
  }
  async verifyCodeToPhoneNumber(req) {
    try {
      const userId = req.user.id;

      const { code, phoneNumber } = req.body;
      if (!code) {
        return BaseService.sendFailedResponse({
          error: "code is required",
        });
      }
      if (!phoneNumber) {
        return BaseService.sendFailedResponse({
          error: "phone Number is required",
        });
      }
      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      if (empty(user.otp)) {
        return BaseService.sendFailedResponse({ error: "OTP not found" });
      }

      if (user.otp !== code) {
        return BaseService.sendFailedResponse({ error: "Invalid OTP" });
      }
      if (user.otpExpiresAt < new Date()) {
        return BaseService.sendFailedResponse({ error: "OTP expired" });
      }

      user.phoneNumber = phoneNumber;
      user.otp = null;
      user.otpExpiresAt = null;
      await user.save();

      return BaseService.sendSuccessResponse({
        message: "Phone updated successfully",
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: "Failed to update phone number",
      });
    }
  }
  async coachDashboardData(req) {
    try {
      const response = {};
      const coachId = req.user.id;

      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      // ✅ Calls today
      const todayCalls = await CallLogModel.find({
        $or: [{ callerId: coachId }, { receiverId: coachId }],
        createdAt: { $gte: startOfDay, $lte: endOfDay },
      });

      // ✅ Chats today (messages sent today)
      const todayChats = await MessageModel.find({
        senderId: coachId,
        createdAt: { $gte: startOfDay, $lte: endOfDay },
      });

      // Combined engagements count
      const unreadMessages = await MessageModel.find({
        receiverId: coachId,
        readBy: { $ne: coachId },
      });

      const unreadCount = unreadMessages.length;

      const newChatsToday = await MessageModel.aggregate([
        {
          $match: {
            createdAt: { $gte: startOfDay, $lte: endOfDay },
            $or: [{ senderId: coachId }, { receiverId: coachId }],
          },
        },
        {
          $project: {
            otherUser: {
              $cond: [
                { $eq: ["$senderId", coachId] },
                "$receiverId",
                "$senderId",
              ],
            },
          },
        },
        {
          $group: {
            _id: "$otherUser",
          },
        },
        {
          $count: "totalNewChatsToday",
        },
      ]);

      const totalNewChats = newChatsToday[0]?.totalNewChatsToday || 0;

      response["engagementsCountCalls"] = todayCalls.length;
      response["engagementsCountChats"] = todayChats.length;
      response["unreadCount"] = unreadCount;
      response["totalNewChats"] = totalNewChats;

      return BaseService.sendSuccessResponse({
        message: response,
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: "Failed to fetch coach dashboard",
      });
    }
  }
  async customerSupport(req) {
    try {
      const whatsappNumber = process.env.SUPPORT_WHATSAPP || "+2347074237297";
      const supportEmail = process.env.SUPPORT_EMAIL || "mutaapp8@gmail.com";
      const supportCall = process.env.SUPPORT_CALL || "+2347074237297";

      return BaseService.sendSuccessResponse({
        message: {
          whatsappNumber,
          supportEmail,
          supportCall,
        },
      });
    } catch (error) {
      console.log(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async deleteUser(req) {
    try {
      const userId = req.user.id;
      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }
      if (user.userType === "admin") {
        return BaseService.sendFailedResponse({
          error: "Admin accounts must be removed by a super admin",
        });
      }

      await deleteUserCascade(userId);

      return BaseService.sendSuccessResponse({
        message: "Your account has been deleted",
      });
    } catch (error) {
      console.error("deleteUser error:", error);
      return BaseService.sendFailedResponse({
        error: "Failed to delete account. Please try again later.",
      });
    }
  }
  async contactUsAction(req) {
    try {
      const { message, name, email, phoneNumber } = req.body;
      if (!message || !email || !name) {
        return BaseService.sendFailedResponse({
          error: "Please provide the required fields",
        });
      }

      const emailHtml = `
      <div style="margin:0; padding:0; background-color:#f0f9ff; font-family: Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f9ff; padding: 20px 0;">
          <tr>
            <td align="center">
              <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.05);">
      
                <!-- Header -->
                <tr>
                  <td style="background:#38bdf8; padding:20px; text-align:center;">
                    <h1 style="margin:0; color:#ffffff; font-size:22px;">Message from ${name}</h1>
                  </td>
                </tr>
      
                <!-- Body -->
                <tr>
                  <td style="padding:30px 25px; color:#444;">
                    <p style="margin:0 0 10px;">${message}</p>
                    ${
                      phoneNumber
                        ? `<p style="margin:10px 0 0;">Phone: <strong>${phoneNumber}</strong></p>`
                        : ""
                    }
                  </td>
                </tr>
      
                <!-- Footer -->
                <tr>
                  <td style="background:#e0f2fe; padding:15px; text-align:center; font-size:12px; color:#888;">
                    © ${new Date().getFullYear()} Your App. All rights reserved.
                  </td>
                </tr>
      
              </table>
            </td>
          </tr>
        </table>
      </div>
      `;

      await sendEmail({
        subject: "Incoming email from contact",
        to: email,
        html: emailHtml,
      });

      return BaseService.sendSuccessResponse({
        message: entry,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to send email to the admin",
      });
    }
  }
  async postCoachGuidance(req) {
    try {
      const post = req.body;
      const coachId = req.user.id;

      const validateRule = {
        text: "string|required",
        userId: "string|required",
        // planType: "string|required"
      };

      const validateMessage = {
        required: ":attribute is required",
        string: ":attribute must be a :attribute.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      if (req.user.userType !== "coach") {
        return BaseService.sendFailedResponse({
          error: "Only coaches can post guidance",
        });
      }

      const coachGuidance = await CoachGuidanceModel.create({
        coachId,
        text: post.text,
        userId: post.userId,
        // planType: post.planType
      });

      return BaseService.sendSuccessResponse({
        message: coachGuidance,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to send email to the admin",
      });
    }
  }
  async updateCoachGuidance(req) {
    try {
      const post = req.body;
      const coachGuidanceId = req.params.id;

      if (req.user.userType !== "coach") {
        return BaseService.sendFailedResponse({
          error: "Only coaches can post guidance",
        });
      }

      const coachGuidanceIdExists = await CoachGuidanceModel.findById(
        coachGuidanceId
      );

      if (!coachGuidanceIdExists) {
        return BaseService.sendFailedResponse({
          error: "coach guidance not found",
        });
      }

      await CoachGuidanceModel.findByIdAndUpdate(coachGuidanceId, post);

      return BaseService.sendSuccessResponse({
        message: "coach guidance updated successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to send email to the admin",
      });
    }
  }
  async updateCoachGuidanceAsSeen(req) {
    try {
      const coachGuidanceId = req.params.id;
      const userId = req.user.id;

      const coachGuidanceIdExists = await CoachGuidanceModel.findById(
        coachGuidanceId
      );

      if (!coachGuidanceIdExists) {
        return BaseService.sendFailedResponse({
          error: "coach guidance not found",
        });
      }

      if (userId !== coachGuidanceIdExists.userId.toString()) {
        return BaseService.sendFailedResponse({
          error: "You are not authorized to update this guidance",
        });
      }

      await CoachGuidanceModel.findByIdAndUpdate(coachGuidanceId, {
        status: "seen",
      });

      return BaseService.sendSuccessResponse({
        message: "coach guidance marked as seen",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to send email to the admin",
      });
    }
  }
  async updateCoachGuidanceAsDone(req) {
    try {
      const coachGuidanceId = req.params.id;
      const userId = req.user.id;

      const coachGuidanceIdExists = await CoachGuidanceModel.findById(
        coachGuidanceId
      );

      if (!coachGuidanceIdExists) {
        return BaseService.sendFailedResponse({
          error: "coach guidance not found",
        });
      }

      if (userId !== coachGuidanceIdExists.userId.toString()) {
        return BaseService.sendFailedResponse({
          error: "You are not authorized to update this guidance",
        });
      }

      await CoachGuidanceModel.findByIdAndUpdate(coachGuidanceId, {
        status: "done",
      });

      return BaseService.sendSuccessResponse({
        message: "coach guidance marked as done",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to send email to the admin",
      });
    }
  }
  async getUserCoachGuidance(req) {
    try {
      const userId = req.user.id;

      const allCoachGuidances = await CoachGuidanceModel.find({
        $or: [{ userId }, { coachId: userId }],
      });

      return BaseService.sendSuccessResponse({
        message: allCoachGuidances,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to get coach guidance",
      });
    }
  }
  async setActivityReminder(req) {
    try {
      const post = req.body;

      const validateRule = {
        dayOfWeek: "string|required",
        time: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        string: ":attribute must be a :attribute.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const user = await UserModel.findById(req.user.id);

      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      user.reminders = {
        dayOfWeek: post.dayOfWeek,
        time: post.time,
      };

      await user.save();

      return BaseService.sendSuccessResponse({
        message: "reminder set successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: "Failed to send email to the admin",
      });
    }
  }
  // async weightAnalysis(req) {
  //   try {
  //     const userId = req.user.id;

  //     const rangeKey = req.query.range || "1W";
  //     const config = ANALYSIS_RANGES[rangeKey];

  //     if (!config) {
  //       return BaseService.sendFailedResponse({ error: "Invalid range" });
  //     }

  //     const user = await UserModel.findById(userId);
  //     if (!user) {
  //       return BaseService.sendFailedResponse({ error: "User not found" });
  //     }

  //     if (!user.weights.length) {
  //       return BaseService.sendSuccessResponse({
  //         meta: { range: rangeKey, unit: "kg" },
  //         summary: null,
  //         graph_data: [],
  //       });
  //     }

  //     /* ------------------------------------
  //      * 1️⃣ Determine startDate & endDate
  //      * ----------------------------------*/
  //     let startDate, endDate;

  //     if (rangeKey === "ALL") {
  //       startDate = new Date(
  //         Math.min(...user.weights.map((w) => new Date(w.recordedAt)))
  //       );
  //       endDate = new Date(
  //         Math.max(...user.weights.map((w) => new Date(w.recordedAt)))
  //       );
  //     } else if (config.days) {
  //       endDate = new Date();
  //       startDate = new Date();
  //       startDate.setDate(startDate.getDate() - config.days);
  //     }

  //     // 🔥 ALWAYS normalize to DAY boundaries
  //     startDate.setHours(0, 0, 0, 0);
  //     endDate.setHours(0, 0, 0, 0);

  //     /* ------------------------------------
  //      * 2️⃣ Fetch weights
  //      * ----------------------------------*/
  //     const graphData = await UserModel.aggregate([
  //       { $match: { _id: new mongoose.Types.ObjectId(userId) } },
  //       { $unwind: "$weights" },
  //       {
  //         $project: {
  //           date: "$weights.recordedAt",
  //           weightKg: {
  //             $toDouble: {
  //               $cond: [
  //                 { $eq: ["$weights.unit", "lbs"] },
  //                 { $multiply: ["$weights.value", 0.453592] },
  //                 "$weights.value",
  //               ],
  //             },
  //           },
  //         },
  //       },
  //       {
  //         $match: {
  //           date: {
  //             $gte: startDate,
  //             $lte: new Date(endDate.getTime() + 86400000),
  //           },
  //         },
  //       },
  //       { $sort: { date: 1 } },
  //     ]);

  //     if (!graphData.length) {
  //       return BaseService.sendSuccessResponse({
  //         meta: { range: rangeKey, unit: "kg" },
  //         summary: null,
  //         graph_data: [],
  //       });
  //     }

  //     /* ------------------------------------
  //      * 3️⃣ Build DAILY buckets
  //      * ----------------------------------*/
  //     const buckets = [];
  //     let cursor = new Date(startDate);

  //     while (cursor <= endDate) {
  //       buckets.push({
  //         date: new Date(cursor),
  //         weight: null,
  //       });
  //       cursor.setDate(cursor.getDate() + 1);
  //     }

  //     /* ------------------------------------
  //      * 4️⃣ Map weights to buckets (daily)
  //      * ----------------------------------*/
  //     buckets.forEach((bucket) => {
  //       const sameDay = graphData.filter((r) =>
  //         UserService.isSameInterval(r.date, bucket.date, "day")
  //       );

  //       if (sameDay.length) {
  //         // take LAST weight of the day (deterministic)
  //         bucket.weight = sameDay[sameDay.length - 1].weightKg;
  //       }
  //     });

  //     /* ------------------------------------
  //      * 5️⃣ Carry forward gaps (ALL included)
  //      * ----------------------------------*/
  //     let lastKnown = null;
  //     buckets.forEach((b) => {
  //       if (b.weight !== null) lastKnown = b.weight;
  //       else b.weight = lastKnown;
  //     });

  //     /* ------------------------------------
  //      * 6️⃣ Summary
  //      * ----------------------------------*/
  //     const previous = buckets[0]?.weight ?? null;
  //     const current = buckets[buckets.length - 1]?.weight ?? null;

  //     let growth = null;
  //     let trend = "stable";

  //     if (previous && current) {
  //       growth = ((current - previous) / previous) * 100;
  //       trend = growth > 0 ? "up" : growth < 0 ? "down" : "stable";
  //     }

  //     /* ------------------------------------
  //      * 7️⃣ Response
  //      * ----------------------------------*/
  //     return BaseService.sendSuccessResponse({
  //       meta: { range: rangeKey, unit: "kg" },
  //       summary: {
  //         current_weight: UserService.round(current, 1),
  //         previous_weight: UserService.round(previous, 1),
  //         growth_percentage: UserService.round(growth, 1),
  //         trend_direction: trend,
  //       },
  //       graph_data: buckets.map((b) => ({
  //         date: b.date.toISOString().split("T")[0],
  //         weight: b.weight !== null ? UserService.round(b.weight, 1) : null,
  //         label: UserService.formatLabel(b.date, "day"), // Mon, Tue, ...
  //       })),
  //     });
  //   } catch (error) {
  //     console.error(error);
  //     return BaseService.sendFailedResponse({
  //       error: this.server_error_message,
  //     });
  //   }
  // }

  async weightAnalysis(req) {
    try {
      const userId = req.query.userId || req.user.id;

      const rangeKey = req.query.range || "1W";
      const config = ANALYSIS_RANGES[rangeKey];

      if (!config) {
        return BaseService.sendFailedResponse({ error: "Invalid range" });
      }

      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      if (!user.weights.length) {
        return BaseService.sendSuccessResponse({
          meta: { range: rangeKey, unit: "kg" },
          summary: null,
          graph_data: [],
        });
      }

      /* ------------------------------------
       * 1️⃣ Determine startDate & endDate
       * ----------------------------------*/
      let startDate, endDate;

      if (rangeKey === "ALL") {
        startDate = new Date(
          Math.min(...user.weights.map((w) => new Date(w.recordedAt)))
        );
        endDate = new Date(
          Math.max(...user.weights.map((w) => new Date(w.recordedAt)))
        );
      } else if (config.days) {
        endDate = new Date();
        startDate = new Date();
        startDate.setDate(startDate.getDate() - config.days);
      }

      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(0, 0, 0, 0);

      /* ------------------------------------
       * 2️⃣ Fetch weights
       * ----------------------------------*/
      const graphData = await UserModel.aggregate([
        { $match: { _id: new mongoose.Types.ObjectId(userId) } },
        { $unwind: "$weights" },
        {
          $project: {
            date: "$weights.recordedAt",
            weightKg: {
              $toDouble: {
                $cond: [
                  { $eq: ["$weights.unit", "lbs"] },
                  { $multiply: ["$weights.value", 0.453592] },
                  "$weights.value",
                ],
              },
            },
          },
        },
        {
          $match: {
            date: {
              $gte: startDate,
              $lte: new Date(endDate.getTime() + 86400000),
            },
          },
        },
        { $sort: { date: 1 } },
      ]);

      if (!graphData.length) {
        return BaseService.sendSuccessResponse({
          meta: { range: rangeKey, unit: "kg" },
          summary: null,
          graph_data: [],
        });
      }

      /* ------------------------------------
       * 3️⃣ Build DAILY buckets
       * ----------------------------------*/
      const buckets = [];
      let cursor = new Date(startDate);

      while (cursor <= endDate) {
        buckets.push({
          date: new Date(cursor),
          weight: null,
        });
        cursor.setDate(cursor.getDate() + 1);
      }

      /* ------------------------------------
       * 4️⃣ Map weights to buckets (daily)
       * ----------------------------------*/
      buckets.forEach((bucket) => {
        const sameDay = graphData.filter((r) =>
          UserService.isSameInterval(r.date, bucket.date, "day")
        );

        if (sameDay.length) {
          bucket.weight = sameDay[sameDay.length - 1].weightKg;
        }
      });

      /* ------------------------------------
       * 5️⃣ Carry forward gaps
       * ----------------------------------*/
      let lastKnown = null;
      buckets.forEach((b) => {
        if (b.weight !== null) lastKnown = b.weight;
        else b.weight = lastKnown;
      });

      /* ------------------------------------
       * 6️⃣ Summary (FIXED)
       * ----------------------------------*/
      // #9: current = latest logged entry, previous = the entry logged right
      // before it (not the first day of the range). Several entries on the
      // same day used to collapse into one bucket, so 75 kg then 70 kg showed
      // previous = current = 70 kg.
      const toKg = (w) => (w.unit === "lbs" ? Number(w.value) * 0.453592 : Number(w.value));
      const sortedEntries = [...user.weights].sort(
        (a, b) => new Date(a.recordedAt) - new Date(b.recordedAt)
      );
      const latestEntry = sortedEntries[sortedEntries.length - 1];
      const previousEntry = sortedEntries.length > 1 ? sortedEntries[sortedEntries.length - 2] : null;

      const current = latestEntry ? toKg(latestEntry) : null;
      const previous = previousEntry ? toKg(previousEntry) : null;
      const changeKg = current !== null && previous !== null ? current - previous : null;

      let growth = null;
      let trend = "stable";

      if (previous !== null && current !== null && previous !== 0) {
        growth = ((current - previous) / previous) * 100;
        trend = growth > 0 ? "up" : growth < 0 ? "down" : "stable";
      }

      const userBmi = this.calculateBMI(user.weight, user.height)

      /* ------------------------------------
       * 7️⃣ Response
       * ----------------------------------*/
      return BaseService.sendSuccessResponse({
        meta: { range: rangeKey, unit: "kg" },
        summary: {
          current_weight: UserService.round(current, 1),
          previous_weight: previous !== null ? UserService.round(previous, 1) : null,
          weight_change_kg: changeKg !== null ? UserService.round(changeKg, 1) : null,
          current_recorded_at: latestEntry?.recordedAt || null,
          previous_recorded_at: previousEntry?.recordedAt || null,
          growth_percentage: growth !== null ? UserService.round(growth, 1) : null,
          bmi: userBmi,
          trend_direction: trend,
        },
        graph_data: buckets.map((b) => ({
          date: b.date.toISOString().split("T")[0],
          // the app reads `weight`; `bmi` kept for older app versions
          weight: b.weight !== null ? UserService.round(b.weight, 1) : null,
          bmi: b.weight !== null ? UserService.round(b.weight, 1) : null,
          label: UserService.formatLabel(b.date, "day"),
        })),
      });
    } catch (error) {
      console.error(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }

  async bmiAnalysis(req) {
    try {
      const userId = req.query.userId || req.user.id;

      const rangeKey = req.query.range || "1W";
      const config = ANALYSIS_RANGES[rangeKey];

      if (!config) {
        return BaseService.sendFailedResponse({ error: "Invalid range" });
      }

      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      if (!user.weights.length || !user.height?.value) {
        return BaseService.sendSuccessResponse({
          meta: { range: rangeKey },
          summary: null,
          graph_data: [],
        });
      }

      /* ------------------------------------
       * 1️⃣ Convert height to meters
       * ----------------------------------*/
      let heightInMeters;

      if (user.height.unit === "cm") {
        heightInMeters = user.height.value / 100;
      } else {
        // ft → meters
        heightInMeters = user.height.value * 0.3048;
      }

      if (!heightInMeters || heightInMeters <= 0) {
        return BaseService.sendFailedResponse({
          error: "Invalid height value",
        });
      }

      /* ------------------------------------
       * 2️⃣ Determine startDate & endDate
       * ----------------------------------*/
      let startDate, endDate;

      if (rangeKey === "ALL") {
        startDate = new Date(
          Math.min(...user.weights.map((w) => new Date(w.recordedAt)))
        );
        endDate = new Date(
          Math.max(...user.weights.map((w) => new Date(w.recordedAt)))
        );
      } else if (config.days) {
        endDate = new Date();
        startDate = new Date();
        startDate.setDate(startDate.getDate() - config.days);
      }

      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(0, 0, 0, 0);

      /* ------------------------------------
       * 3️⃣ Fetch weights & calculate BMI
       * ----------------------------------*/
      const graphData = await UserModel.aggregate([
        { $match: { _id: new mongoose.Types.ObjectId(userId) } },
        { $unwind: "$weights" },
        {
          $project: {
            date: "$weights.recordedAt",
            weightKg: {
              $toDouble: {
                $cond: [
                  { $eq: ["$weights.unit", "lbs"] },
                  { $multiply: ["$weights.value", 0.453592] },
                  "$weights.value",
                ],
              },
            },
          },
        },
        {
          $match: {
            date: {
              $gte: startDate,
              $lte: new Date(endDate.getTime() + 86400000),
            },
          },
        },
        { $sort: { date: 1 } },
      ]);

      if (!graphData.length) {
        return BaseService.sendSuccessResponse({
          meta: { range: rangeKey },
          summary: null,
          graph_data: [],
        });
      }

      /* ------------------------------------
       * 4️⃣ Build DAILY buckets
       * ----------------------------------*/
      const buckets = [];
      let cursor = new Date(startDate);

      while (cursor <= endDate) {
        buckets.push({
          date: new Date(cursor),
          bmi: null,
        });
        cursor.setDate(cursor.getDate() + 1);
      }

      /* ------------------------------------
       * 5️⃣ Map BMI to buckets
       * ----------------------------------*/
      buckets.forEach((bucket) => {
        const sameDay = graphData.filter((r) =>
          UserService.isSameInterval(r.date, bucket.date, "day")
        );

        if (sameDay.length) {
          const lastWeight = sameDay[sameDay.length - 1].weightKg;
          bucket.bmi = lastWeight / (heightInMeters * heightInMeters);
        }
      });

      /* ------------------------------------
       * 6️⃣ Carry forward gaps
       * ----------------------------------*/
      let lastKnown = null;
      buckets.forEach((b) => {
        if (b.bmi !== null) lastKnown = b.bmi;
        else b.bmi = lastKnown;
      });

      /* ------------------------------------
       * 7️⃣ Summary
       * ----------------------------------*/
      // Current = BMI from the latest weight entry; previous = from the entry
      // before it (same rule as the weight card, #9). Before, "previous" was
      // the first day of the range, so after logging a new weight the two
      // often showed the same number.
      const bmiOf = (w) => {
        const kg = w.unit === "lbs" ? Number(w.value) * 0.453592 : Number(w.value);
        return kg / (heightInMeters * heightInMeters);
      };
      const entries = [...user.weights]
        .filter((w) => w && w.value != null && w.recordedAt)
        .sort((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt));
      const current = entries.length ? bmiOf(entries[entries.length - 1]) : null;
      const previous = entries.length > 1 ? bmiOf(entries[entries.length - 2]) : null;

      let growth = null;
      let trend = "stable";

      if (previous !== null && current !== null && previous !== 0) {
        growth = ((current - previous) / previous) * 100;
        trend = growth > 0 ? "up" : growth < 0 ? "down" : "stable";
      }

      /* ------------------------------------
       * 8️⃣ Response
       * ----------------------------------*/
      return BaseService.sendSuccessResponse({
        meta: { range: rangeKey },
        summary: {
          current_bmi: UserService.round(current, 1),
          previous_bmi: UserService.round(previous, 1),
          growth_percentage: UserService.round(growth, 1),
          trend_direction: trend,
        },
        graph_data: buckets.map((b) => ({
          date: b.date.toISOString().split("T")[0],
          bmi: b.bmi !== null ? UserService.round(b.bmi, 1) : null,
          label: UserService.formatLabel(b.date, "day"),
        })),
      });
    } catch (error) {
      console.error(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }

  async getCoachSubscribedUser(req) {
    try {
      const coachId = req.user.id;
      const now = new Date();

      // Includes users who picked this coach as primary (coachId) or as one of
      // several coaches (coaches[]). Gift subscriptions have no
      // nextPaymentDate, so currentPeriodEnd is used instead.
      const subscriptions = await SubscriptionModel.find({
        status: "active",
        $and: [
          { $or: [{ coachId }, { "coaches.coach": coachId }] },
          {
            $or: [
              { currentPeriodEnd: { $gte: now } },
              { nextPaymentDate: { $gte: now } },
              { currentPeriodEnd: { $exists: false } },
            ],
          },
        ],
      })
        .populate({
          path: "user",
          select: "-password -otp -emailToken",
        })
        .lean();

      const seen = new Set();
      const users = subscriptions
        .map((sub) => sub.user)
        .filter((u) => u && !seen.has(String(u._id)) && seen.add(String(u._id)));

      return BaseService.sendSuccessResponse({
        message: users,
      });
    } catch (error) {
      console.error(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async getClientGrowthStats(req) {
    const ranges = getClientGrowthDateRanges();

    const rangeEqui = ["today", "yesterday", "last7Days", "last30Days"];
    const range =
      req.query.range && rangeEqui.includes(req.query.range)
        ? req.query.range
        : "today";

    let result = {};
    const coachId = req.user.id;

    const [totalChats, totalAudioCalls, totalVideoCalls, totalSubs] =
      await Promise.all([
        MessageModel.countDocuments({
          // createdAt: { $gte: range.from, $lt: range.to },
          $or: [{ senderId: coachId }, { receiverId: coachId }],
        }),

        CallLogModel.countDocuments({
          callType: "audio",
          // createdAt: { $gte: range.from, $lt: range.to },
          $or: [{ callerId: coachId }, { receiverId: coachId }],
        }),

        CallLogModel.countDocuments({
          callType: "video",
          // createdAt: { $gte: range.from, $lt: range.to },
          $or: [{ callerId: coachId }, { receiverId: coachId }],
        }),

        SubscriptionModel.aggregate([
          {
            $match: {
              coachId: new mongoose.Types.ObjectId(coachId),
              status: "active",
              // createdAt: { $gte: range.from, $lt: range.to },
            },
          },
          { $group: { _id: "$user" } },
          { $count: "total" },
        ]),
      ]);

    const totals = {};
    totals.totalChats = totalChats;
    totals.totalAudioCalls = totalAudioCalls;
    totals.totalVideoCalls = totalVideoCalls;
    totals.totalSubs = totalSubs[0]?.total || 0;

    for (const [key, range] of Object.entries(ranges)) {
      const [chats, audioCalls, videoCalls, coachSubAgg] = await Promise.all([
        MessageModel.countDocuments({
          createdAt: { $gte: range.from, $lt: range.to },
          $or: [{ senderId: coachId }, { receiverId: coachId }],
        }),

        CallLogModel.countDocuments({
          callType: "audio",
          createdAt: { $gte: range.from, $lt: range.to },
          $or: [{ callerId: coachId }, { receiverId: coachId }],
        }),

        CallLogModel.countDocuments({
          callType: "video",
          createdAt: { $gte: range.from, $lt: range.to },
          $or: [{ callerId: coachId }, { receiverId: coachId }],
        }),

        SubscriptionModel.aggregate([
          {
            $match: {
              coachId: new mongoose.Types.ObjectId(coachId),
              status: "active",
              createdAt: { $gte: range.from, $lt: range.to },
            },
          },
          { $group: { _id: "$user" } },
          { $count: "total" },
        ]),
      ]);

      result[key] = {
        clients: coachSubAgg[0]?.total || 0,
        chats,
        audioCalls,
        videoCalls,
      };
    }

    const selectedRange = result[range];

    result = { ...totals, [range]: selectedRange };

    return BaseService.sendSuccessResponse({ message: result });
  }

  async getCoachWeeklyPerformanceGraph(req) {
    const coachId = req.user.id;

    const thisWeek = getWeekRange(0);
    const lastWeek = getWeekRange(-1);

    const [thisWeekData, lastWeekData] = await Promise.all([
      UserService.getWeekData(thisWeek, coachId),
      UserService.getWeekData(lastWeek, coachId),
    ]);

    return BaseService.sendSuccessResponse({
      message: {
        thisWeek: thisWeekData,
        lastWeek: lastWeekData,
      },
    });
  }

  async couponBalance(req) {
    try {
      const userId = req.user.id;
  
      let balance = await CouponBalanceModel.findOne({
        userId,
      }).lean();
  
      // Return a default balance if none exists
      if (!balance) {
        balance = {
          userId,
          balance: 0,
        };
      }
  
      return BaseService.sendSuccessResponse({
        message: balance,
      });
    } catch (error) {
      console.error(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  
  async myCoupons(req) {
    try {
      const userId = req.user.id;
  
      const coupons = await CouponModel.find({
        giftedByUserId: userId,
      })
        .populate({
          path: "usedByUserId",
          select: "-password -otp -emailToken",
        })
        .sort({ createdAt: -1 })
        .lean();
  
      return BaseService.sendSuccessResponse({
        message: coupons,
      });
    } catch (error) {
      console.error(error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }

  async getSubscriptionStats(req){
    try {
      const userId = req.user.id
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return BaseService.sendFailedResponse({error: "Invalid user ID"});
      }
  
      const user = await UserModel.findById(userId).select(
        "_id firstName lastName email phoneNumber"
      );
  
      if (!user) {
        return BaseService.sendFailedResponse({error: "User not found"});
      }
  
      /**
       * ---------------------------------------------------------
       * 1. COUPONS USED
       * ---------------------------------------------------------
       * Coupons that this user has actually redeemed.
       */
      const couponsUsed = await CouponModel.find({
        usedByUserId: userId,
        // used: true,
      })
      .populate({
        path: "giftedByUserId",
        select: "firstName lastName email",
      })
      .populate({
        path: "usedByUserId",
        select: "firstName lastName email",
      })
        .sort({ updatedAt: -1 })
        .lean();
  
      /**
       * ---------------------------------------------------------
       * 2. GIFTS SENT
       * ---------------------------------------------------------
       * Coupons created/gifted by this user.
       */
      const giftsSent = await CouponModel.find({
        giftedByUserId: userId,
      })
      .populate({
        path: "giftedByUserId",
        select: "firstName lastName email",
      })
      .populate({
        path: "usedByUserId",
        select: "firstName lastName email",
      })
      .sort({ createdAt: -1 })
      .lean();
  
      /**
       * ---------------------------------------------------------
       * 3. GIFTS RECEIVED
       * ---------------------------------------------------------
       * There isn't a `recipientUserId` in your Coupon model.
       *
       * So the most reliable field currently available is
       * recipientEmail.
       */
      const phoneDigits = (user.phoneNumber || "").replace(/\D/g, "").slice(-10);
      const receivedOr = [{ recipientUserId: user._id }];
      if (user.email) receivedOr.push({ recipientEmail: new RegExp(`^${user.email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") });
      if (phoneDigits.length === 10) receivedOr.push({ phoneNumber: new RegExp(`${phoneDigits}$`) });
      const giftsReceived = await CouponModel.find({
        $or: receivedOr,
      })
      .populate({
        path: "giftedByUserId",
        select: "firstName lastName email",
      })
      .populate({
        path: "usedByUserId",
        select: "firstName lastName email",
      })
        .sort({ createdAt: -1 })
        .lean();
  
      /**
       * ---------------------------------------------------------
       * 4. SUBSCRIPTION HISTORY
       * ---------------------------------------------------------
       */
      const subscriptionHistory = await SubscriptionModel.find({
        user: userId,
      })
        .populate({
          path: "planId",
        })
        .populate({
          path: "coachId",
          select: "firstName lastName email",
        })
        .sort({ createdAt: -1 })
        .lean();
  
      /**
       * ---------------------------------------------------------
       * 5. CURRENT ACTIVE SUBSCRIPTION
       * ---------------------------------------------------------
       */
      // Same rule as /get-subscription-status: an ended period is not active
      // (this said "active" for expired users).
      const activeSubscription = await SubscriptionModel.findOne({
        user: userId,
        ...activeAccessFilter(),
      })
        .populate("planId")
        .sort({ currentPeriodEnd: -1 })
        .lean();
  
      let subscriptionDaysLeft = 0;
  
      if (activeSubscription?.currentPeriodEnd) {
        const now = new Date();
        const expiryDate = new Date(activeSubscription.currentPeriodEnd);
  
        const difference =
          expiryDate.getTime() - now.getTime();
  
        if (difference > 0) {
          subscriptionDaysLeft = Math.ceil(
            difference / (1000 * 60 * 60 * 24)
          );
        }
      }
  
      const responseObject = {
        coupons: {
          used: couponsUsed,
          usedCount: couponsUsed.length,
  
          giftsSent,
          giftsSentCount: giftsSent.length,
  
          giftsReceived,
          giftsReceivedCount: giftsReceived.length,
        },
  
        subscription: {
          active: !!activeSubscription,
  
          current: activeSubscription,
  
          daysLeft: subscriptionDaysLeft,
  
          history: subscriptionHistory,
  
          historyCount: subscriptionHistory.length,
        },
      };
      return BaseService.sendSuccessResponse({message: responseObject})
    } catch (error) {
      console.error("getSubscriptionStats error:", error);
      // was `throw error`: the request then never answered
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  };

  static calculateExpiryDateBasedOnPlan(paystackPlanCode) {
    const now = new Date();
    if (paystackPlanCode.includes("monthly")) {
      now.setMonth(now.getMonth() + 1);
    } else if (paystackPlanCode.includes("yearly")) {
      now.setFullYear(now.getFullYear() + 1);
    }
    return now;
  }

  static async getWeekData(range, coachId) {
    const [chats, calls, subs] = await Promise.all([
      MessageModel.aggregate([
        {
          $match: {
            createdAt: { $gte: range.from, $lt: range.to },
            $or: [{ senderId: coachId }, { receiverId: coachId }],
          },
        },
        {
          $group: {
            _id: { $dayOfWeek: "$createdAt" }, // 1 = Sunday
            total: { $sum: 1 },
          },
        },
      ]),

      CallLogModel.aggregate([
        {
          $match: {
            createdAt: { $gte: range.from, $lt: range.to },
            callType: { $in: ["audio", "video"] },
            $or: [{ callerId: coachId }, { receiverId: coachId }],
          },
        },
        {
          $group: {
            _id: { $dayOfWeek: "$createdAt" },
            total: { $sum: 1 },
          },
        },
      ]),

      SubscriptionModel.aggregate([
        {
          $match: {
            coachId,
            status: "active",
            createdAt: { $gte: range.from, $lt: range.to },
          },
        },
        {
          $group: {
            _id: { $dayOfWeek: "$createdAt" },
            total: { $sum: 1 },
          },
        },
      ]),
    ]);

    // Initialize Monday → Sunday
    const days = {
      monday: 0,
      tuesday: 0,
      wednesday: 0,
      thursday: 0,
      friday: 0,
      saturday: 0,
      sunday: 0,
    };

    const mapDay = (mongoDay) => {
      const map = {
        1: "sunday",
        2: "monday",
        3: "tuesday",
        4: "wednesday",
        5: "thursday",
        6: "friday",
        7: "saturday",
      };
      return map[mongoDay];
    };

    const merge = (arr) => {
      arr.forEach(({ _id, total }) => {
        const day = mapDay(_id);
        days[day] += total;
      });
    };

    merge(chats);
    merge(calls);
    merge(subs);

    return days;
  }

  static isSameInterval(date1, date2, interval) {
    const d1 = new Date(date1);
    const d2 = new Date(date2);

    if (interval === "day") {
      return (
        d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate()
      );
    }

    if (interval === "week") {
      const startOfWeek = (d) => {
        const date = new Date(d);
        const day = date.getDay() || 7; // Sunday fix
        date.setDate(date.getDate() - day + 1);
        date.setHours(0, 0, 0, 0);
        return date;
      };

      return startOfWeek(d1).getTime() === startOfWeek(d2).getTime();
    }

    if (interval === "month") {
      return (
        d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth()
      );
    }

    return false;
  }
  static round(value, decimals = 0) {
    if (value === null || value === undefined || isNaN(value)) return null;
    return Number(Math.round(value + "e" + decimals) + "e-" + decimals);
  }

  static async countByDateRange(Model, dateField, range) {
    return Model.countDocuments({
      [dateField]: { $gte: range.from, $lt: range.to },
    });
  }

  static formatLabel(date, interval) {
    const d = new Date(date);

    if (interval === "day") {
      // Mon, Tue, Wed
      return d.toLocaleDateString("en-US", { weekday: "short" });
    }

    if (interval === "week") {
      // Sep 1
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    }

    if (interval === "month") {
      // Sep 2024
      return d.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      });
    }

    return "";
  }
}

module.exports = UserService;
