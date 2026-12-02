import { upload } from '@vercel/blob/client';

((w) => {
    w.vercelBlobClient = {
        upload,
    };
})(window);
