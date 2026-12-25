import { compare, hash } from "bcrypt";
import { User } from "../../user/models/user.model.js";
import { asyncHandler } from "../../../utils/async_handler.js";
import { cookieOptions, sendToken } from "../../../utils/send_token.js";
import { clearLoginTries, countLoginTry } from "../../../utils/login_limit.js";
import { cleanEmail, cleanPassword, cleanUsername, HttpError, toUsername } from "../../../utils/validate.js";

const DEFAULT_AVATAR_URL =
  "https://res.cloudinary.com/dhysbx7mk/image/upload/v1734113464/echorealm/placeholder_xymc9y.jpg";

//To register a new user
export const registerUser = asyncHandler(async (req, res) => {
  const { avatarUrl } = req.body;
  const username = cleanUsername(req.body.username);
  const email = cleanEmail(req.body.email);
  const password = cleanPassword(req.body.password);

  if (await User.exists({ $or: [{ username }, { email }] })) {
    throw new HttpError(409, "User with email or username already exists");
  }

  const user = await User.create({
    avatar: { url: typeof avatarUrl === "string" && avatarUrl ? avatarUrl : DEFAULT_AVATAR_URL, publicId: null },
    email,
    password: await hash(password, 10),
    username,
  });

  sendToken(res, user, 201, "User registered Successfully");
});

//To login
export const loginUser = asyncHandler(async (req, res) => {
  const { email, username, password } = req.body;
  const login = username || email;

  if (typeof login !== "string" || typeof password !== "string" || !login.trim() || !password) {
    throw new HttpError(400, "Enter your username and password.");
  }

  // Older accounts may have been stored with spaces in the username.
  const user = await User.findOne(
    username ? { username: { $in: [toUsername(username), username.trim().toLowerCase()] } } : { email }
  );

  if (!user) throw new HttpError(403, "User does not exist");

  await countLoginTry(user._id);

  // Accounts created before hashing still hold plain text; upgrade them on login.
  const isHashed = /^\$2[aby]\$/.test(user.password);
  const isPasswordValid = isHashed
    ? await compare(password, user.password)
    : user.password === password;

  if (!isPasswordValid) throw new HttpError(403, "Invalid user credentials");
  await clearLoginTries(user._id);

  if (!isHashed) {
    user.password = await hash(password, 10);
    await user.save();
  }

  sendToken(res, user, 201, "Login Success");
});

//view profile
export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user).select("-password");
  res.status(200).json({ success: true, user });
});

//To logout
export const logoutUser = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .cookie("echo-token", "", { ...cookieOptions, maxAge: 0 })
    .json({ success: true, message: "Logged out successfully" });
});
