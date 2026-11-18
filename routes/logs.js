const express = require('express');
const middleware = require('../middleware/middleware.js');
const fs = require('fs');
const Log = require('../lib/models/Log.js');
const VERBOSE = process.env.VERBOSE === 'true';

const router = express.Router();

const createLog = (req) => Log.create({
  token: req.params.token,
  type: 'http',
  method: req.method,
  link: req.url,
  userAgent: req.headers['user-agent'],
  ipAddress: req.ip,
  body: JSON.stringify(req.body),
  header: req.headers
});

router.get('/:token/pic', async (req, res) => {
  try {
    await createLog(req);
    return res.redirect(301, "/public/1px.png");
  } catch (e) {
    if (VERBOSE) console.log(e);
    return res.status(500).send('ko');
  }
});

router.get('/:token/frame', async (req, res) => {
  try {
    if (req.query.url === undefined) return res.status(400).send('ko');
    await createLog(req);
    let frame = fs.readFileSync('public/frame.html', 'utf8');
    frame = frame.replace(/CHANGEURL/g, req.query.url);
    if (req.query.title !== undefined) frame = frame.replace(/CHANGETITLE/g, req.query.title);
    if (req.query.inject !== undefined) frame = frame.replace(/\/\*CHANGEJS\*\//g, req.query.inject);
    return res.status(200).send(frame);
  } catch (e) {
    if (VERBOSE) console.log(e);
    return res.status(500).send('ko');
  }
});

router.all('/:token', async (req, res) => {
  try {
    await createLog(req);
    if (req.query.url !== undefined) {
      return res.status(200).redirect(req.query.url);
    } else {
      if (req.query.inject !== undefined && req.query.mime !== undefined) {
        return res.status(200).setHeader('Content-Type', req.query.mime).send(req.query.inject);
      } else {
        return res.status(200).send("ok");
      }
    }
  } catch (e) {
    if (VERBOSE) console.log(e);
    return res.status(500).send('ko');
  }
});

router.get('/', middleware.isLoggedIn, async (req, res) => {
  // get all the logs or search with ?token, paginated with ?page & ?limit
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 50, 1), 500);
    const skip = (page - 1) * limit;
    if (req.query.token) {
      const filter = { token: req.query.token };
      const [logs, total] = await Promise.all([
        Log.find(filter).skip(skip).limit(limit),
        Log.countDocuments(filter)
      ]);
      if (logs.length < 1) return res.status(404).send({ msg: 'no log matching tokens' });
      return res.status(200).send({
        logs,
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      });
    }
    const [logs, total] = await Promise.all([
      Log.find({}).skip(skip).limit(limit),
      Log.countDocuments({})
    ]);
    return res.status(200).send({
      logs,
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    });
  } catch (e) {
    if (VERBOSE) {
      console.log(e)
    }
    return res.status(500).send({ msg: 'internal server error' });
  }
});


module.exports = router;

