const http = require('http');

http.get('http://localhost:3000/api/students/4', (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log('Status:', res.statusCode);
    console.log('Body:', data);
  });
}).on('error', (err) => {
  console.log('Error:', err.message);
});

http.get('http://localhost:3000/api/students/STU-003', (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log('STU-003 Status:', res.statusCode);
  });
}).on('error', (err) => {
  console.log('Error:', err.message);
});
