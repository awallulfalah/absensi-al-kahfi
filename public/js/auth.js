// Redirect ke login jika response 401
async function fetchAuth(url, options = {}) {
    const res = await fetch(url, options);
    if (res.status === 401) {
        window.location.href = '/login';
        throw new Error('Unauthorized');
    }
    return res;
}

// Handle 401 untuk fetch biasa - wrap promise
function handleAuthFailure(promise) {
    return promise.then(res => {
        if (res.status === 401) {
            window.location.href = '/login';
            throw new Error('Unauthorized');
        }
        return res;
    });
}
