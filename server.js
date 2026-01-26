console.log("Loading app module...")
const app = require('./app');
console.log("Starting webserver...")
app.listen(8080, function(){
        console.log("Webserver running on http://127.0.0.1:8080")
});