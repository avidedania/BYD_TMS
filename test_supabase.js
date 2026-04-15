const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

// Load .env.local
dotenv.config({ path: path.resolve(__dirname, 'frontend/.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase URL or Key in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testConnection() {
  console.log('Testing connection to:', supabaseUrl);
  try {
    // Try to reach the Supabase REST API
    const { data, error } = await supabase.from('_non_existent_table_just_to_test_connection_').select('*').limit(1);
    
    // If we get an error like "relation does not exist", it means we reached the DB!
    // If we get "Invalid API Key", then the key is wrong.
    if (error) {
      if (error.code === 'PGRST104') {
        console.log('✅ Connection successful (API reached, table not found as expected)');
      } else if (error.message.includes('Invalid API key') || error.code === '401') {
        console.error('❌ Invalid API Key');
      } else {
        console.log('Connection message:', error.message);
        // If it's just a table missing, it's fine.
        if (error.message.includes('relation') || error.message.includes('does not exist')) {
            console.log('✅ Connection successful (Database reached)');
        } else {
            console.error('❌ Error:', error);
        }
      }
    } else {
      console.log('✅ Connection successful (Table found or empty result)');
    }
  } catch (err) {
    console.error('❌ Unexpected error:', err.message);
  }
}

testConnection();
