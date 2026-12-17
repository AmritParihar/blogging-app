// Shared helpers for the dashboard pages

function getCookie(name) {
    const row = document.cookie.split('; ').find((part) => part.startsWith(name + '='));
    return row ? row.slice(name.length + 1) : undefined;
}

// Make user-supplied text safe to place inside HTML
function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
}

function formatDate(value) {
    return new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

// Call the API as the logged-in user. Returns the JSON, or throws with the server's message.
async function api(path, { method = 'GET', body } = {}) {
    const response = await fetch(path, {
        method,
        headers: {
            'Authorization': `Bearer ${getCookie('authToken')}`,
            'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 401) {
        window.location.href = '/login.html';
        throw new Error('Please log in again.');
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || result.error || 'Something went wrong');
    return result;
}
