# 🎟️ Event Ease – Workshop & Event Registration Platform

Event Ease is a full-stack web application built using the **MERN Stack (MongoDB, Express.js, React.js, and Node.js)**. It provides a centralized platform for discovering workshops, registering for events, and managing event activities.

The platform allows users to explore upcoming events and manage their registrations, while administrators can create, update, and manage workshops through an admin dashboard.

## ✨ Features

- User registration and login
- Browse and explore workshops
- View event details
- Register for events
- Manage personal registrations
- Admin dashboard for event management
- Create, update, and delete events
- Track participants and event capacity

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend |
| Node.js | Backend runtime |
| Express.js | REST API |
| MongoDB | Database |
| Mongoose | MongoDB object modeling |
| JWT | Authentication |
| CSS / Tailwind CSS | Styling |

## 📂 Project Structure

```text
event-ease/
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── backend/
│   ├── models/
│   ├── routes/
│   ├── controllers/
│   ├── middleware/
│   ├── config/
│   ├── server.js
│   └── package.json
│
└── README.md
```

## 🚀 Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/event-ease.git
```

### 2. Navigate to the project

```bash
cd event-ease
```

### 3. Setup Backend

```bash
cd backend
npm install
```

Create a `.env` file inside the backend directory:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
```

Start the backend server:

```bash
npm run dev
```

### 4. Setup Frontend

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

The application will be available at the local URL provided by your frontend development server.

## 🎯 Project Objective

The objective of Event Ease is to simplify workshop and event management by providing an efficient, user-friendly platform for event organizers and participants.

This project also demonstrates the integration of frontend, backend, and database technologies in a real-world full-stack application.

## 👨‍💻 Author

Developed as a MERN Stack Workshop Project.

---

⭐ If you find this project useful, feel free to star the repository!