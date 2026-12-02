process.env.ADMIN_PASSWORD = "test-admin-password-for-vitest-only";
Object.assign(process.env, { NODE_ENV: "test" });
process.env.MONGODB_URI = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/voice_forms_test_placeholder";
