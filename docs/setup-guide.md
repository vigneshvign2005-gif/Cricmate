# CricMate Web Application Setup & Deployment Guide

## 1. Prerequisites
1. **Node.js 18+ LTS & npm**
2. **MongoDB 7+ Community Server** (local `mongodb://127.0.0.1:27017/cricmate`) OR a **MongoDB Atlas** cluster URI.

## 2. Environment Configuration (`CricMate/backend/.env`)
Copy `CricMate/backend/.env.example` to `CricMate/backend/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/cricmate
JWT_SECRET=replace_with_a_secure_random_secret
CLIENT_URL=http://localhost:8081
JWT_EXPIRES_IN=1d
CORS_ALLOWED_ORIGINS=http://localhost:5000,http://127.0.0.1:5500,http://localhost:5500,http://localhost:8081,http://localhost:3000
COOKIE_SECURE=false
```
- For **MongoDB Atlas**, set `MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/cricmate?retryWrites=true&w=majority`.

## 3. Install Dependencies & Start Server
```bash
cd CricMate/backend
npm install
npm start
```
- **Web Application**: `http://localhost:5000/index.html` and `http://localhost:5000/login.html`
- **API Health Check**: `GET http://localhost:5000/api/health`
  Returns:
  ```json
  {
    "status": "UP",
    "application": "CricMate",
    "database": "connected"
  }
  ```

## 4. Run Automated Tests
```bash
cd CricMate/backend
npm test
```
