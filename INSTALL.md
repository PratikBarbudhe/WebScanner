# Web Vulnerability Scanner - Installation Guide

## Prerequisites
Before setting up the Web Vulnerability Scanner, make sure you have the following installed:

- Node.js (v14 or higher recommended)
- npm (Node Package Manager)
- MongoDB (local installation or MongoDB Atlas account)
- Git (for cloning the repository)

## Installation Steps

### 1. Clone the Repository
```bash
git clone https://github.com/yourusername/web-vulnerability-scanner.git
cd web-vulnerability-scanner
```

### 2. Set Up the Backend Server

Navigate to the server directory:
```bash
cd server
```

Install dependencies:
```bash
npm install
```

Create a `.env` file in the server directory with the following variables:
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/web-scanner
JWT_SECRET=your_secret_key_change_this_in_production
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

Note: Replace `your_secret_key_change_this_in_production` with a strong, random string for production use. You can also use MongoDB Atlas URI instead of the local MongoDB connection.

Create the uploads directory for reports:
```bash
mkdir -p uploads/reports
```

### 3. Set Up the Frontend Client

Navigate to the client directory:
```bash
cd ../client
```

Install dependencies:
```bash
npm install
```

### 4. Running the Application

#### Development Mode

1. Start the backend server (from the server directory):
```bash
npm run dev
```

2. In a new terminal, start the frontend client (from the client directory):
```bash
npm start
```

The application should now be running:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

#### Production Mode

For production deployment:

1. Build the React frontend:
```bash
cd client
npm run build
```

2. Configure the backend to serve the static files (the server is already set up for this).

3. Start the server in production mode:
```bash
cd ../server
NODE_ENV=production npm start
```

## Configuration Options

### MongoDB Connection
You can use a local MongoDB instance or connect to MongoDB Atlas by updating the `MONGO_URI` in the `.env` file.

### Security Settings
For production deployment, make sure to:
- Change the JWT_SECRET to a strong, random string
- Enable HTTPS
- Set appropriate security headers
- Configure proper MongoDB authentication

## Troubleshooting

### MongoDB Connection Issues
- Ensure MongoDB is running: `mongod --version`
- Check the connection string in your `.env` file
- Verify network settings if using Atlas

### API Connection Issues
- Ensure both frontend and backend servers are running
- Check that the proxy in `client/package.json` points to the correct backend URL
- Verify network/firewall settings

### Scanner Issues
- The scanner automatically uses an installed Chrome, Edge, or Brave browser, regardless of its version. If none is found, it uses Puppeteer's downloaded browser.
- For a Chromium-based browser installed in a non-standard location, set `PUPPETEER_EXECUTABLE_PATH` in the server `.env` file.
- Some vulnerability tests require permissions and may be blocked by security policies
- Ensure you have legal permission to scan the target websites
- For XSS and CSRF tests, modern browsers might have built-in protections that affect results

## Additional Resources

- [MongoDB Documentation](https://docs.mongodb.com/)
- [React Documentation](https://reactjs.org/docs/getting-started.html)
- [Express.js Documentation](https://expressjs.com/)
- [OWASP Top Ten](https://owasp.org/www-project-top-ten/) - Learn about common vulnerabilities 