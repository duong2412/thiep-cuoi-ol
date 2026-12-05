export default async function handler(req, res) {
    const rawHost = Array.isArray(req.headers?.host)
        ? req.headers.host[0]
        : (req.headers?.host || '');
    const host = rawHost.trim().toLowerCase();

    if (!host) {
        return res.redirect(302, '/index.html');
    }

    let html;
    try {
        const response = await fetch(`https://${host}/index.html`);
        if (!response.ok) {
            return res.redirect(302, '/index.html');
        }
        html = await response.text();
    } catch {
        return res.redirect(302, '/index.html');
    }

    if (host.startsWith('quynhnhu-')) {
        html = html
            .replaceAll('Vũ Huynh &amp; Quỳnh Như', 'Quỳnh Như &amp; Vũ Huynh')
            .replaceAll('Vũ Huynh & Quỳnh Như', 'Quỳnh Như & Vũ Huynh');
    }

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600');
    return res.status(200).send(html);
}
