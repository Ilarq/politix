#!/bin/bash

# Set environment variables for Vercel deployment
vercel env add NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY production <<< "pk_test_YWxsb3dpbmcta2luZ2Zpc2gtNTEuY2xlcmsuYWNjb3VudHMuZGV2JA"
vercel env add CLERK_SECRET_KEY production <<< "sk_test_lDex2wVvTbqkuIehxLyqBUZWBqjt6r90fRrcsPqVfQ"
vercel env add NEWS_API_KEY production <<< "8f6eab55302942c69131089787d49d13"
vercel env add GNEWS_API_KEY production <<< "b8e49f2e64502ac8e83c92019ea12646"
vercel env add ALPHA_VANTAGE_API_KEY production <<< "0O6OCUIO2E2C549U"
vercel env add NODE_ENV production <<< "production"

echo "Environment variables set successfully!"
