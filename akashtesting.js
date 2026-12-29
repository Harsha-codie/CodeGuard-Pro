const API_KEY = "demo_api_key_123456789";
const DB_PASSWORD = "admin123";
const JWT_SECRET = "my_super_secret_key";

function connectDatabase() {
    console.log("Connecting with password:", DB_PASSWORD);
}

function authenticate() {
    return JWT_SECRET;
}

connectDatabase();
