# Chirpy

Chirpy is a RESTful HTTP API built with TypeScript and Express.js. It provides user authentication, chirp management, refresh tokens, webhooks, and other backend features.

## Technologies

* TypeScript
* Node.js
* Express.js
* PostgreSQL
* Drizzle ORM
* JWT
* bcrypt

## Features

* User registration and login
* Password hashing
* JWT authentication
* Refresh tokens
* User authorization
* Create and retrieve chirps
* Filter chirps by author
* Sort chirps by creation date
* Delete chirps
* Polka webhooks
* Chirpy Red membership
* API key authentication
* Error handling

## Getting Started

### Prerequisites

Make sure you have:

* Node.js
* PostgreSQL
* npm

### Installation

Clone the repository and install the dependencies:

```bash
git clone <your-repository-url>
cd chirpy
npm install
```

### Environment Variables

Create a `.env` file in the project root:

```env
DB_URL="your-database-url"
PLATFORM="dev"
JWT_SECRET="your-jwt-secret"
POLKA_KEY="your-polka-api-key"
```

> Never commit your `.env` file to GitHub.

### Database

Run the database migrations before starting the server.

### Run the Server

```bash
npm run dev
```

The server runs on:

```text
http://localhost:8080
```

## API Endpoints

| Method | Endpoint               | Description                   |
| ------ | ---------------------- | ----------------------------- |
| POST   | `/api/users`           | Create a user                 |
| POST   | `/api/login`           | Login                         |
| PUT    | `/api/users`           | Update the authenticated user |
| GET    | `/api/chirps`          | Get chirps                    |
| POST   | `/api/chirps`          | Create a chirp                |
| GET    | `/api/chirps/:chirpId` | Get a chirp                   |
| DELETE | `/api/chirps/:chirpId` | Delete a chirp                |
| POST   | `/api/refresh`         | Refresh an access token       |
| POST   | `/api/revoke`          | Revoke a refresh token        |
| POST   | `/api/polka/webhooks`  | Handle Polka webhooks         |

## Query Parameters

The chirps endpoint supports filtering and sorting:

```text
GET /api/chirps?authorId=<user-id>
GET /api/chirps?sort=asc
GET /api/chirps?sort=desc
```

The default sorting order is `asc`.

## Authentication

Chirpy uses JWT access tokens for authentication.

Protected endpoints require an `Authorization` header:

```text
Authorization: Bearer <access-token>
```

Refresh tokens are used to obtain new access tokens.

## Webhooks

Chirpy integrates with Polka through webhooks.

The webhook endpoint is:

```text
POST /api/polka/webhooks
```

The endpoint uses an API key to verify that webhook requests come from the expected service.

## Project Structure

```text
chirpy/
├── src/
│   ├── app/
│   ├── db/
│   │   ├── migrations/
│   │   └── queries/
│   ├── auth.ts
│   ├── config.ts
│   └── index.ts
├── .gitignore
├── package.json
├── tsconfig.json
└── drizzle.config.ts
```

## License

This project was built as part of a backend learning project.
