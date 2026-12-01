const publicConfig=require('../lib/public-config');
module.exports = function handler(_request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.status(200).json(publicConfig());
};
