const HOST_REDIRECTS = new Map([
    ['daihuynh-quynhnhu.vercel.app', 'vuhuynh-quynhnhu.vercel.app'],
    ['quynhnhu-daihuynh.vercel.app', 'quynhnhu-vuhuynh.vercel.app'],
]);

export default function middleware(request) {
    const url = new URL(request.url);
    const targetHost = HOST_REDIRECTS.get(url.hostname.toLowerCase());

    if (targetHost) {
        url.protocol = 'https:';
        url.hostname = targetHost;
        url.port = '';
        return Response.redirect(url.toString(), 308);
    }

    return undefined;
}

export const config = {
    matcher: ['/', '/(.*)'],
};
