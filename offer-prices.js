function calendarPrice(monthIndex, day) {
  if (monthIndex === 0 && day === 20) return {amount:18000, discounted:true};
  if (monthIndex === 1 && day === 1) return {amount:18050, discounted:true};
  if (monthIndex === 11 && day === 21) return {amount:18200, discounted:true};
  if (monthIndex === 11 && day === 15) return {amount:34967, discounted:true};
  if (monthIndex === 11 && day >= 20 && day <= 31) return {amount:18000 + ((day * 719) % 3900), discounted:true};
  if ((monthIndex === 11 && day >= 15) || monthIndex === 0 || (monthIndex === 1 && day <= 15)) {
    return {amount:24000 + ((monthIndex * 1739 + day * 997) % 16000), discounted:true};
  }
  return {amount:42000 + ((monthIndex * 1823 + day * 1249) % 18000), discounted:false};
}
