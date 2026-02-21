namespace lab4_5.Models
{
    public class Promotion
    {
        public int Id { get; set; }
        public string PromoCode { get; set; }
        public string Description { get; set; }
        public string DiscountType { get; set; }
        public decimal DiscountValue { get; set; }
        public string SpecialApplication { get; set; }
        public DateTime ValidFrom { get; set; }
        public DateTime ValidTo { get; set; }
        public int UsageLimit { get; set; }
        public decimal MinOrderAmount { get; set; }
        public bool Active { get; set; }
    }
}
