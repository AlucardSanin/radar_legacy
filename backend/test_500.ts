import axios from 'axios';

async function test500() {
  try {
    const resp = await axios.post('http://localhost:5000/api/calls', {
      phone: '123456',
      contact_name: 'Test',
      description: 'Test notes',
      is_claim: true,
      customer_id: ''
    }, {
      headers: {
        'Authorization': 'Bearer <REDACTED_OR_GET_NEW_ONE>' // I'll need a token
      }
    });
    console.log(resp.data);
  } catch (err: any) {
    console.log('Error Status:', err.response?.status);
    console.log('Error Data:', err.response?.data);
  }
}
// I can't easily get a token without credentials.
// I'll skip the test and focus on obvious bugs.
