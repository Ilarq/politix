# Politix - Political Engagement Platform

A modern web platform for political engagement, inspired by Reddit, where users can discuss, vote on, and track presidential approval ratings.

## Features

- Reddit-style voting and discussion system
- Real-time presidential approval ratings
- News feed integration
- Historical president comparison
- User profiles with political affiliation
- Push notifications for major events
- Admin dashboard

## Tech Stack

### Frontend
- Next.js 14
- React
- Tailwind CSS
- Framer Motion
- Chart.js
- Clerk Authentication

### Backend
- Node.js
- Express.js
- PostgreSQL
- Prisma ORM

### Services
- NewsAPI/GNews
- OneSignal
- Clerk Auth

## Getting Started

1. Clone the repository
2. Install dependencies:
   ```bash
   cd frontend
   npm install
   cd ../backend
   npm install
   ```

3. Set up environment variables:
   - Copy `.env.example` to `.env` in both frontend and backend directories
   - Fill in the required API keys and configuration

4. Start the development servers:
   ```bash
   # Frontend
   cd frontend
   npm run dev

   # Backend
   cd backend
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) in your browser

## Environment Variables

### Frontend (.env)
```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key
NEXT_PUBLIC_NEWS_API_KEY=your_news_api_key
NEXT_PUBLIC_ONESIGNAL_APP_ID=your_onesignal_app_id
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### Backend (.env)
```
DATABASE_URL="postgresql://user:password@localhost:5432/politix"
PORT=3001
```

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details. 