import { configure } from '@vendia/serverless-express';
import app from './index';

// SAM builds this entry point (CommonJS, Node 24) and invokes `handler`
// for every API Gateway HTTP API event routed to `/api/{proxy+}`.
// The app's `app.listen` guard (`require.main === module`) never fires in
// the Lambda bundle, so the HTTP server path stays local-only.
export const handler = configure({ app });
