const { getSettings, paidCount } = require('../lib/db');
const { send, handler } = require('../lib/http');

/* Données publiques du site : jamais de liens privés ici. */
module.exports = handler(['GET'], async (req, res) => {
  const s = await getSettings();
  const paid = await paidCount();
  send(res, 200, {
    title: s.title, subtitle: s.subtitle, date: s.date, time: s.time, dateLabel: s.dateLabel, timeLabel: s.timeLabel,
    priceOld: s.priceOld, price: s.price, whatsapp: s.whatsapp, contactEmail: s.contactEmail, trainer: s.trainer,
    paymentReady: !!s.paymentLink, seatsMax: s.seats, seats: paid, seatsLeft: Math.max(0, s.seats - paid)
  });
});
