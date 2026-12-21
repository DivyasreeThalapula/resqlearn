import {
  listMyCertificatesAndBadges,
  listStaffCertificates,
  verifyCertificateByCode,
} from "./certificate.service.js";

export const mine = async (req, res, next) => {
  try {
    const data = await listMyCertificatesAndBadges(req.user);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const verify = async (req, res, next) => {
  try {
    const { code } = req.validated?.params ?? req.params;
    const data = await verifyCertificateByCode(code);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const staffList = async (req, res, next) => {
  try {
    const items = await listStaffCertificates(req.user);
    res.json({ success: true, data: { items } });
  } catch (err) {
    next(err);
  }
};
