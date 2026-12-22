// Runs before each test file, before the app is imported — the JWT strategy
// and rate limiters read these at import time.
process.env.NODE_ENV = "test";
process.env.secret = "test-access-secret-0123456789abcdef0123456789";
process.env.refresh_secret = "test-refresh-secret-0123456789abcdef012345";
// Tests log in far more often than the production limits allow.
process.env.AUTH_RATE_LIMIT_PER_IP = "100000";
process.env.AUTH_RATE_LIMIT_PER_ACCOUNT = "100000";
delete process.env.AUTH_DEBUG_CODES;
delete process.env.FILE_STORAGE;
// Keep the real Wing keys in .env out of the tests. Empty rather than deleted,
// because dotenv would fill a missing value back in.
// Same for the banks: a test that pays through one sets its own.
process.env.ACLEDA_SECRET_KEY = "";
process.env.ABA_API_KEY = "";
// And the SMS service: tests that register set a key and replace fetch.
process.env.NOMSA_API_KEY = "";
// Both banks are on in the tests (the default is ABA only).
process.env.PAYMENT_BANKS = "ABA,ACLEDA";
