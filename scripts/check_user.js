const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://pdeokdgwjdpbxkqcvywy.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'sb_secret_eyamJ4_7pGMtE2BQo3jSNg_hemFGxno';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkUser(email) {
    console.log(`Checking for user: ${email}`);

    // Check Employees
    const { data: employee, error: empError } = await supabase
        .from('employees')
        .select('*')
        .eq('email', email)
        .single();

    if (employee) {
        console.log('Found in EMPLOYEES:', employee);
    } else {
        console.log('Not found in EMPLOYEES');
        if (empError && empError.code !== 'PGRST116') console.error(empError);
    }

    // Check Admins
    const { data: admin, error: admError } = await supabase
        .from('admins')
        .select('*')
        .eq('email', email)
        .single();

    if (admin) {
        console.log('Found in ADMINS:', admin);
    } else {
        console.log('Not found in ADMINS');
    }

    // Check Clients
    const { data: client, error: clientError } = await supabase
        .from('clients')
        .select('*')
        .eq('email', email)
        .single();

    if (client) {
        console.log('Found in CLIENTS:', client);
    } else {
        console.log('Not found in CLIENTS');
    }
}

checkUser('avidedania2@gmail.com');
