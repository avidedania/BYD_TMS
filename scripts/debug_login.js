async function testLogin() {
    const email = 'Avidedania2@gmail.com'; // Testing Uppercase
    const role = 'employee';

    console.log(`Testing login for ${email} (Mixed Case) as ${role}...`);

    try {
        const response = await fetch('http://localhost:3000/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, role })
        });

        console.log(`Status: ${response.status}`);
        const data = await response.json();
        console.log('Response Body:', JSON.stringify(data, null, 2));

    } catch (error) {
        console.error('Fetch Error:', error);
    }
}

testLogin();
