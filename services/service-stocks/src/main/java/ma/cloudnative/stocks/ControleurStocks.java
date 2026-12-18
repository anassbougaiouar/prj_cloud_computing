package ma.cloudnative.stocks;
import jakarta.validation.Valid; import jakarta.validation.constraints.Min; import org.springframework.http.HttpStatus; import org.springframework.web.bind.annotation.*; import org.springframework.web.server.ResponseStatusException; import java.util.*; import java.util.concurrent.ConcurrentHashMap;
@RestController @RequestMapping("/api/inventory") public class ControleurStocks {
 private final Map<Long,Stock> stocks=new ConcurrentHashMap<>();
 public ControleurStocks(){stocks.put(1L,new Stock(1,40));stocks.put(2L,new Stock(2,12));}
 @GetMapping public Collection<Stock> all(){return stocks.values().stream().sorted(Comparator.comparing(Stock::productId)).toList();}
 @GetMapping("/{id}") public Stock one(@PathVariable("id") long id){var s=stocks.get(id);if(s==null)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Stock introuvable");return s;}
 @PutMapping("/{id}") public Stock set(@PathVariable("id") long id,@Valid @RequestBody StockInput input){var stock=new Stock(id,input.quantity());stocks.put(id,stock);return stock;}
 public record Stock(long productId,int quantity){} public record StockInput(@Min(0) int quantity){}
}
