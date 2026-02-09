async function testProfile() {
    const userId = '66bcbd00-0ec0-483b-96dd-73fa1dc01364'; // User ID from check_user.js

    console.log(`Testing profile fetch for user ID: ${userId}`);

    try {
        const response = await fetch('http://localhost:3000/api/profile', {
            method: 'GET',
            headers: {
                'x-user-id': userId
            }
        });

        console.log(`Status: ${response.status}`);
        const data = await response.json();
        console.log('Response Body:', JSON.stringify(data, null, 2));

    } catch (error) {
        console.error('Fetch Error:', error);
    }
}

testProfile();
