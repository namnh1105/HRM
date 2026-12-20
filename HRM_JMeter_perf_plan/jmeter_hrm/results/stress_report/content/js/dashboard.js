/*
   Licensed to the Apache Software Foundation (ASF) under one or more
   contributor license agreements.  See the NOTICE file distributed with
   this work for additional information regarding copyright ownership.
   The ASF licenses this file to You under the Apache License, Version 2.0
   (the "License"); you may not use this file except in compliance with
   the License.  You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
var showControllersOnly = false;
var seriesFilter = "";
var filtersOnlySampleSeries = true;

/*
 * Add header in statistics table to group metrics by category
 * format
 *
 */
function summaryTableHeader(header) {
    var newRow = header.insertRow(-1);
    newRow.className = "tablesorter-no-sort";
    var cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Requests";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 3;
    cell.innerHTML = "Executions";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 7;
    cell.innerHTML = "Response Times (ms)";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Throughput";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 2;
    cell.innerHTML = "Network (KB/sec)";
    newRow.appendChild(cell);
}

/*
 * Populates the table identified by id parameter with the specified data and
 * format
 *
 */
function createTable(table, info, formatter, defaultSorts, seriesIndex, headerCreator) {
    var tableRef = table[0];

    // Create header and populate it with data.titles array
    var header = tableRef.createTHead();

    // Call callback is available
    if(headerCreator) {
        headerCreator(header);
    }

    var newRow = header.insertRow(-1);
    for (var index = 0; index < info.titles.length; index++) {
        var cell = document.createElement('th');
        cell.innerHTML = info.titles[index];
        newRow.appendChild(cell);
    }

    var tBody;

    // Create overall body if defined
    if(info.overall){
        tBody = document.createElement('tbody');
        tBody.className = "tablesorter-no-sort";
        tableRef.appendChild(tBody);
        var newRow = tBody.insertRow(-1);
        var data = info.overall.data;
        for(var index=0;index < data.length; index++){
            var cell = newRow.insertCell(-1);
            cell.innerHTML = formatter ? formatter(index, data[index]): data[index];
        }
    }

    // Create regular body
    tBody = document.createElement('tbody');
    tableRef.appendChild(tBody);

    var regexp;
    if(seriesFilter) {
        regexp = new RegExp(seriesFilter, 'i');
    }
    // Populate body with data.items array
    for(var index=0; index < info.items.length; index++){
        var item = info.items[index];
        if((!regexp || filtersOnlySampleSeries && !info.supportsControllersDiscrimination || regexp.test(item.data[seriesIndex]))
                &&
                (!showControllersOnly || !info.supportsControllersDiscrimination || item.isController)){
            if(item.data.length > 0) {
                var newRow = tBody.insertRow(-1);
                for(var col=0; col < item.data.length; col++){
                    var cell = newRow.insertCell(-1);
                    cell.innerHTML = formatter ? formatter(col, item.data[col]) : item.data[col];
                }
            }
        }
    }

    // Add support of columns sort
    table.tablesorter({sortList : defaultSorts});
}

$(document).ready(function() {

    // Customize table sorter default options
    $.extend( $.tablesorter.defaults, {
        theme: 'blue',
        cssInfoBlock: "tablesorter-no-sort",
        widthFixed: true,
        widgets: ['zebra']
    });

    var data = {"OkPercent": 80.5164658960006, "KoPercent": 19.483534103999396};
    var dataset = [
        {
            "label" : "FAIL",
            "data" : data.KoPercent,
            "color" : "#FF6347"
        },
        {
            "label" : "PASS",
            "data" : data.OkPercent,
            "color" : "#9ACD32"
        }];
    $.plot($("#flot-requests-summary"), dataset, {
        series : {
            pie : {
                show : true,
                radius : 1,
                label : {
                    show : true,
                    radius : 3 / 4,
                    formatter : function(label, series) {
                        return '<div style="font-size:8pt;text-align:center;padding:2px;color:white;">'
                            + label
                            + '<br/>'
                            + Math.round10(series.percent, -2)
                            + '%</div>';
                    },
                    background : {
                        opacity : 0.5,
                        color : '#000'
                    }
                }
            }
        },
        legend : {
            show : true
        }
    });

    // Creates APDEX table
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [0.30979270742282244, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [0.31639895405304447, 500, 1500, "PAY.1 GET /payrolls/me"], "isController": false}, {"data": [0.3110875706214689, 500, 1500, "SEARCH.1 GET /employees/search"], "isController": false}, {"data": [0.3135649063353102, 500, 1500, "PAY.2 GET /employees/me"], "isController": false}, {"data": [0.3056814220982921, 500, 1500, "REPORT.3 GET /employees/stats"], "isController": false}, {"data": [0.3111762720445532, 500, 1500, "LSUB.1 POST /leave-requests"], "isController": false}, {"data": [0.31490000938878976, 500, 1500, "ATT.1 GET /attendances/me/today"], "isController": false}, {"data": [0.33727709190672156, 500, 1500, "REPORT.1 GET /payrolls/month/{m}/year/{y}"], "isController": false}, {"data": [0.3111450495418312, 500, 1500, "LOGIN.2 GET /employees/me"], "isController": false}, {"data": [0.2718009303699328, 500, 1500, "LOGIN.1 POST /auth/login"], "isController": false}, {"data": [0.3398964896489649, 500, 1500, "LAPP.2 PUT /leave-requests/{id}/approve"], "isController": false}, {"data": [0.31003460207612454, 500, 1500, "REPORT.2 GET /attendances/stats"], "isController": false}, {"data": [0.2642857142857143, 500, 1500, "LAPP.1 GET /leave-requests/pending"], "isController": false}, {"data": [0.31479203142005396, 500, 1500, "ATT.2 GET /attendances/me/history"], "isController": false}, {"data": [0.35490196078431374, 500, 1500, "SETUP.1 POST /auth/login (1 lan/VU)"], "isController": false}]}, function(index, item){
        switch(index){
            case 0:
                item = item.toFixed(3);
                break;
            case 1:
            case 2:
                item = formatDuration(item);
                break;
        }
        return item;
    }, [[0, 0]], 3);

    // Create statistics table
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 172751, 33658, 19.483534103999396, 2370.675179883216, 0, 14880, 4081.5, 6907.9000000000015, 7506.800000000003, 8656.980000000003, 95.936641642759, 147.37159940589044, 67.06811604000687], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["PAY.1 GET /payrolls/me", 21416, 4109, 19.18658946581995, 2388.618649607775, 0, 13424, 1599.5, 6431.9000000000015, 7314.950000000001, 9041.980000000003, 11.945526702569438, 10.211103048888473, 5.804847688921829], "isController": false}, {"data": ["SEARCH.1 GET /employees/search", 16992, 3196, 18.80885122410546, 2438.72610640303, 0, 14874, 1119.5, 6429.0, 7351.099999999991, 9109.349999999999, 9.495883273061969, 11.551554574888497, 14.505229268166774], "isController": false}, {"data": ["PAY.2 GET /employees/me", 21246, 4002, 18.836486868116353, 2412.7565659418315, 0, 14374, 1599.5, 6457.9000000000015, 7316.950000000001, 9043.970000000005, 11.899441153046102, 12.965730079595644, 5.813674402794627], "isController": false}, {"data": ["REPORT.3 GET /employees/stats", 2869, 562, 19.58870686650401, 2443.591146741031, 0, 11284, 1132.0, 6344.0, 7339.5, 9417.5, 1.6121419179375374, 1.5064124907985976, 2.4072461527952598], "isController": false}, {"data": ["LSUB.1 POST /leave-requests", 23702, 4395, 18.542739009366297, 2456.5783478187495, 0, 14380, 2455.5, 6660.0, 7598.0, 9393.960000000006, 13.204942354426402, 14.556595900601359, 7.89504079171574], "isController": false}, {"data": ["ATT.1 GET /attendances/me/today", 21302, 3784, 17.763590273213783, 2437.2572528401192, 0, 12331, 1766.0, 6426.800000000003, 7311.950000000001, 9059.970000000005, 11.879719374951202, 9.826103972988722, 5.953241306974078], "isController": false}, {"data": ["REPORT.1 GET /payrolls/month/{m}/year/{y}", 2916, 567, 19.444444444444443, 2076.203703703702, 0, 10496, 827.0, 5609.900000000001, 6518.050000000001, 7875.049999999997, 1.6273211369818217, 1.8747221440541948, 2.4455497827866703], "isController": false}, {"data": ["LOGIN.2 GET /employees/me", 13423, 4202, 31.30447738955524, 1930.0508828130892, 0, 11517, 886.0, 5032.0, 5850.799999999999, 7436.960000000005, 7.493373586793173, 8.00578655842269, 3.2971422310817857], "isController": false}, {"data": ["LOGIN.1 POST /auth/login", 13543, 2318, 17.11585320829949, 2134.986044450999, 0, 9716, 1309.0, 5227.0, 5831.799999999999, 7018.0, 7.5294899928335575, 14.247324772080452, 1.6339042452969181], "isController": false}, {"data": ["LAPP.2 PUT /leave-requests/{id}/approve", 4444, 897, 20.184518451845186, 2149.991674167413, 0, 12255, 622.0, 6096.5, 7112.0, 8800.75, 2.482886853214679, 3.2177836185966773, 3.9572618774834454], "isController": false}, {"data": ["REPORT.2 GET /attendances/stats", 2890, 568, 19.653979238754324, 2412.566089965396, 0, 13468, 1100.5, 6344.5, 7207.799999999999, 9108.610000000004, 1.6175234317018923, 1.5014896720919, 2.4154443036729534], "isController": false}, {"data": ["LAPP.1 GET /leave-requests/pending", 5600, 1115, 19.910714285714285, 2876.574642857149, 0, 12538, 2249.0, 6851.300000000004, 7772.9, 9533.799999999996, 3.115765718898955, 46.24297618254437, 4.702135144529801], "isController": false}, {"data": ["ATT.2 GET /attendances/me/history", 21133, 3837, 18.15643779870345, 2449.917853593911, 0, 14880, 1629.5, 6541.0, 7400.950000000001, 9206.990000000002, 11.81935784080416, 10.577555792641663, 6.438789299169071], "isController": false}, {"data": ["SETUP.1 POST /auth/login (1 lan/VU)", 1275, 106, 8.313725490196079, 2542.309019607842, 122, 10334, 1297.0, 6373.200000000003, 7089.200000000001, 8075.120000000001, 0.8137117124706584, 1.927028387848827, 0.19508077664315518], "isController": false}]}, function(index, item){
        switch(index){
            // Errors pct
            case 3:
                item = item.toFixed(2) + '%';
                break;
            // Mean
            case 4:
            // Mean
            case 7:
            // Median
            case 8:
            // Percentile 1
            case 9:
            // Percentile 2
            case 10:
            // Percentile 3
            case 11:
            // Throughput
            case 12:
            // Kbytes/s
            case 13:
            // Sent Kbytes/s
                item = item.toFixed(2);
                break;
        }
        return item;
    }, [[0, 0]], 0, summaryTableHeader);

    // Create error table
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": [{"data": ["Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 10457, 31.068393843959832, 6.053221110152763], "isController": false}, {"data": ["400", 84, 0.24956919603066136, 0.04862489942171102], "isController": false}, {"data": ["401", 4542, 13.494562956800761, 2.6292177758739457], "isController": false}, {"data": ["500/Internal Server Error", 45, 0.1336977835878543, 0.026049053261630904], "isController": false}, {"data": ["Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 18530, 55.05377621962089, 10.726421265289346], "isController": false}]}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 172751, 33658, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 18530, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 10457, "401", 4542, "400", 84, "500/Internal Server Error", 45], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": ["PAY.1 GET /payrolls/me", 21416, 4109, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 2296, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 1366, "401", 442, "500/Internal Server Error", 5, "", ""], "isController": false}, {"data": ["SEARCH.1 GET /employees/search", 16992, 3196, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 1888, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 1028, "401", 276, "500/Internal Server Error", 4, "", ""], "isController": false}, {"data": ["PAY.2 GET /employees/me", 21246, 4002, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 2272, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 1312, "401", 413, "500/Internal Server Error", 5, "", ""], "isController": false}, {"data": ["REPORT.3 GET /employees/stats", 2869, 562, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 311, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 175, "401", 73, "500/Internal Server Error", 3, "", ""], "isController": false}, {"data": ["LSUB.1 POST /leave-requests", 23702, 4395, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 2599, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 1423, "401", 366, "500/Internal Server Error", 7, "", ""], "isController": false}, {"data": ["ATT.1 GET /attendances/me/today", 21302, 3784, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 2190, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 1222, "401", 365, "500/Internal Server Error", 7, "", ""], "isController": false}, {"data": ["REPORT.1 GET /payrolls/month/{m}/year/{y}", 2916, 567, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 334, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 162, "401", 71, "", "", "", ""], "isController": false}, {"data": ["LOGIN.2 GET /employees/me", 13423, 4202, "401", 1876, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 1500, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 824, "500/Internal Server Error", 2, "", ""], "isController": false}, {"data": ["LOGIN.1 POST /auth/login", 13543, 2318, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 1437, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 877, "500/Internal Server Error", 4, "", "", "", ""], "isController": false}, {"data": ["LAPP.2 PUT /leave-requests/{id}/approve", 4444, 897, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 632, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 179, "400", 84, "500/Internal Server Error", 2, "", ""], "isController": false}, {"data": ["REPORT.2 GET /attendances/stats", 2890, 568, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 329, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 159, "401", 78, "500/Internal Server Error", 2, "", ""], "isController": false}, {"data": ["LAPP.1 GET /leave-requests/pending", 5600, 1115, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 463, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 400, "401", 252, "", "", "", ""], "isController": false}, {"data": ["ATT.2 GET /attendances/me/history", 21133, 3837, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 2272, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 1231, "401", 330, "500/Internal Server Error", 4, "", ""], "isController": false}, {"data": ["SETUP.1 POST /auth/login (1 lan/VU)", 1275, 106, "Non HTTP response code: java.net.SocketException/Non HTTP response message: Connection reset", 99, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: 136.85.82.55:80 failed to respond", 7, "", "", "", "", "", ""], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
