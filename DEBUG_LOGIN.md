# 🔍 Debugging Admin Login

## Steps to Debug

1. **Open Browser Console** (F12)
2. **Check for Errors** - Look for any red error messages
3. **Click Login Button** - Watch the console for:
   - "API_BASE configured as: ..."
   - "Login button clicked" or "Fallback login button click"
   - "Login function called"
   - "Attempting login with: admin@threat.local"
   - "API Request: POST /api/admin/login"
   - "API Response status: 200"
   - "Login result: {success: true, token: ...}"

## Common Issues

### Issue 1: Button Click Not Registered
**Symptoms**: No console logs when clicking button
**Solution**: Check if button has `type="button"` attribute

### Issue 2: API Request Fails
**Symptoms**: Console shows "API request failed" or CORS error
**Solution**: 
- Check if server is running on port 5000
- Check browser console for CORS errors
- Verify API_BASE is empty string for localhost

### Issue 3: Login Returns Error
**Symptoms**: "Login failed" alert appears
**Solution**: Check console for error details

## Test Manually

Open browser console and run:
```javascript
// Test API directly
fetch('/api/admin/login', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({email: 'admin@threat.local', password: 'admin123'})
})
.then(r => r.json())
.then(console.log)
.catch(console.error);

// Test login function
window.adminLogin();
```

## Expected Console Output

```
API_BASE configured as: (empty - using relative URLs)
Admin login button found, attaching event listener
Login button clicked
Login function called
Email input: <input...>
Password input: <input...>
Email: admin@threat.local
Password length: 8
Attempting login with: admin@threat.local
API Request: POST /api/admin/login {method: "POST", headers: {...}, body: "..."}
API Response status: 200 OK
API Response data: {success: true, token: "threat-admin-demo-token"}
Login result: {success: true, token: "threat-admin-demo-token"}
Login successful! Token received
Admin state saved to localStorage
UI updated
Rules loaded
Dashboard refreshed
```
