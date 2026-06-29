FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package config
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application source code
COPY . .

# Expose port
EXPOSE 3000

# Run application
CMD ["npm", "start"]
