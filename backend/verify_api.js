const axios = require('axios');
require('dotenv').config({ path: '../.env' });

async function verifyAPI() {
    const API_URL = 'http://localhost:5000/api';
    
    // We can't easily get a token without credentials, but we can check if the route exists (401 is better than 404)
    try {
        const response = await axios.get(`${API_URL}/warranties/active`);
        console.log('Response status:', response.status);
    } catch (error) {
        if (error.response) {
            console.log('Status code:', error.response.status);
            if (error.response.status === 401) {
                console.log('✅ Route exists and is protected (401 Unauthorized)');
            } else if (error.response.status === 404) {
                console.log('❌ Route NOT found (404)');
            } else {
                console.log('Unexpected status:', error.response.status);
            }
        } else {
            console.error('Error connecting to server:', error.message);
        }
    }
}

verifyAPI();
