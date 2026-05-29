'use strict';
const success   = (res, data, message = 'OK', status = 200) => res.status(status).json({ success: true, message, data });
const created   = (res, data, message = 'Created')           => res.status(201).json({ success: true, message, data });
const error     = (res, message, status = 400)               => res.status(status).json({ success: false, message });
const paginated = (res, data, meta)                          => res.status(200).json({ success: true, data, meta });
module.exports = { success, created, error, paginated };
