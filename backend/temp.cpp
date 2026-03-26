import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);

        int a = sc.nextInt();   // input 1
        int b = sc.nextInt();   // input 2

        int sum = a + b;

        System.out.println(sum);  // output

        sc.close();
    }
}